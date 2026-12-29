#!/bin/sh
# Runs before nginx starts (the base image's /docker-entrypoint.d). The page's
# link preview tags are built from CLOISTR_APP_URL (nginx.conf.template), so a
# deployment without it would advertise a broken address. Refuse to start and
# say why, rather than serve that. specs/sanctuary-core SN-O3.
set -eu
case "${CLOISTR_APP_URL:-}" in
  "")
    echo "sanctuary: CLOISTR_APP_URL is not set. Set it to this deployment's address, for example https://staging.cloistr.xyz. Refusing to start." >&2
    exit 1 ;;
  */)
    echo "sanctuary: CLOISTR_APP_URL must not end with '/' (got '$CLOISTR_APP_URL'). Refusing to start." >&2
    exit 1 ;;
  https://*|http://*) ;;
  *)
    echo "sanctuary: CLOISTR_APP_URL must start with https:// or http:// (got '$CLOISTR_APP_URL'). Refusing to start." >&2
    exit 1 ;;
esac
