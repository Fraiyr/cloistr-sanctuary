#!/bin/sh
# Fail-closed runtime config: the image must never fall back to production.
#
#   scripts/test-config-fail-closed.sh <image>
#
# 1. Run with no CLOISTR_* env: the container must refuse to start and say
#    why. With only CLOISTR_APP_URL set, /config.js must name no cloistr.xyz
#    host and must not leak an unsubstituted ${CLOISTR_...} placeholder.
# 2. Run with every CLOISTR_* env set to a staging value: /config.js must carry
#    exactly those values.
set -eu
IMAGE=${1:?usage: $0 <image>}
PORT=${PORT:-18080}
fail=0
check() { if eval "$2"; then echo "PASS $1"; else echo "FAIL $1"; fail=1; fi; }

serve() {  # serve <name> [docker -e args...]; prints /config.js
  name=$1; shift
  docker run -d --rm --name "$name" -p "127.0.0.1:$PORT:8080" "$@" "$IMAGE" >/dev/null
  i=0; until curl -fs "http://127.0.0.1:$PORT/health" >/dev/null 2>&1; do i=$((i+1)); [ $i -lt 50 ] || break; sleep 0.2; done
  curl -fs "http://127.0.0.1:$PORT/config.js"
  docker stop "$name" >/dev/null
}

# refuses <name> [docker -e args...]: starts the image and waits up to 15 s for
# it to exit. Prints "exited <code>" and its log, or "still running" if it did
# not stop (an image without the guard), then removes the container.
refuses() {
  name=$1; shift
  docker run -d --name "$name" "$@" "$IMAGE" >/dev/null
  i=0; while [ "$(docker inspect -f '{{.State.Running}}' "$name")" = true ] && [ $i -lt 75 ]; do i=$((i+1)); sleep 0.2; done
  if [ "$(docker inspect -f '{{.State.Running}}' "$name")" = true ]; then echo "still running"
  else echo "exited $(docker inspect -f '{{.State.ExitCode}}' "$name")"; fi
  docker logs "$name" 2>&1
  docker rm -f "$name" >/dev/null
}

# No env at all: the startup guard (docker/05-require-app-url.sh) must refuse
# to start and name the missing setting.
none=$(refuses sanctuary-failclosed-none)
check "refuses to start without CLOISTR_APP_URL" 'printf %s "$none" | grep -q "^exited [1-9]" && printf %s "$none" | grep -q "CLOISTR_APP_URL is not set"'
slash=$(refuses sanctuary-failclosed-slash -e CLOISTR_APP_URL=https://stage.test/)
check "refuses a CLOISTR_APP_URL ending in /" 'printf %s "$slash" | grep -q "^exited [1-9]" && printf %s "$slash" | grep -q "must not end with"'

# Only the app address set: every other address stays empty, never production.
bare=$(serve sanctuary-failclosed-bare -e CLOISTR_APP_URL=https://stage.test)
echo "app url only: $bare"
check "no production host without env" '! printf %s "$bare" | grep -q "cloistr\.xyz"'
check "no unsubstituted placeholder"   '! printf %s "$bare" | grep -q "\${"'

set -- -e CLOISTR_RELAY_URL=wss://relay.stage.test -e CLOISTR_SIGNER_URL=https://signer.stage.test \
  -e CLOISTR_BLOSSOM_URL=https://files.stage.test -e CLOISTR_DISCOVERY_URL=https://discover.stage.test \
  -e CLOISTR_APP_URL=https://stage.test -e CLOISTR_ENVIRONMENT=staging
for s in space tasks pages stash email vault me relay discover; do
  set -- "$@" -e "CLOISTR_SVC_$(echo $s | tr a-z A-Z)=https://$s.stage.test"
done
env_js=$(serve sanctuary-failclosed-env "$@")
echo "with env: $env_js"
check "relay from env"    'printf %s "$env_js" | grep -q "\"relayUrl\":\"wss://relay.stage.test\""'
check "signer from env"   'printf %s "$env_js" | grep -q "\"signerUrl\":\"https://signer.stage.test\""'
check "environment from env" 'printf %s "$env_js" | grep -q "\"environment\":\"staging\""'
for s in space tasks pages stash email vault me relay discover; do
  check "service $s from env" "printf %s \"\$env_js\" | grep -q '\"$s\":\"https://$s.stage.test\"'"
done
check "no production host with env" '! printf %s "$env_js" | grep -q "cloistr\.xyz"'
exit $fail
