#!/bin/sh
# What the web server writes down: the route, the status, size and time. Never
# an internet address, a real path, a query, the previous page or the browser.
#
#   scripts/test-log-less.sh <image> [docker run args...]
#
# Sends requests that carry known secrets everywhere a visitor could put them,
# then searches ALL of the container's output for them.
set -eu
IMAGE=${1:?usage: $0 <image> [docker run args...]}; shift
PORT=${PORT:-18081}
NAME=sanctuary-log-less-$$
U=http://127.0.0.1:$PORT
fail=0
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$NAME" -p "127.0.0.1:$PORT:8080" -e CLOISTR_APP_URL=https://stage.test "$@" "$IMAGE" >/dev/null
i=0; until curl -fs "$U/health" >/dev/null 2>&1; do i=$((i+1)); [ $i -lt 50 ] || { docker logs "$NAME"; exit 1; }; sleep 0.2; done

get() { curl -s -o /dev/null -A zz-browser -e https://zz-previous.test/zz-from -H 'X-Forwarded-For: 203.0.113.77' -H 'Cookie: s=zz-cookie' -H 'Authorization: Bearer zz-token' "$@" || true; }
get "$U/?token=zz-query"
get "$U/zz-person@stage.test?x=zz-query"
get "$U/assets/zz-missing-file.js"
get "$U/privacy/zz-person"
get -X POST -d zz-body "$U/"
get --path-as-is "$U/../zz-dots"
get -H "X-Big: $(head -c 40000 /dev/zero | tr '\0' z)" "$U/zz-too-big"
printf 'zz-not-http\r\n\r\n' | timeout 2 nc 127.0.0.1 "$PORT" >/dev/null 2>&1 || true
sleep 1
log=$(docker logs "$NAME" 2>&1)
lines=$(printf '%s\n' "$log" | grep -c 'route=' || true)
# The control: without request lines, finding no secret would prove nothing.
if [ "$lines" -ge 7 ]; then echo "PASS requests are logged by route ($lines lines)"; else echo "FAIL only $lines request lines"; fail=1; fi
for s in zz- 203.0.113.77 "$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}' "$NAME")" 127.0.0.1; do
  if printf '%s' "$log" | grep -qF -- "$s"; then echo "FAIL '$s' is in the log:"; printf '%s\n' "$log" | grep -F -- "$s" | cut -c1-200 | head -3; fail=1; else echo "PASS no '$s'"; fi
done
printf '%s\n' "$log" | grep 'route=' | tail -8
exit $fail
