#!/bin/sh
# Calls a Logixa cron endpoint with the bearer secret from /opt/logixa/.env.
# Usage: cron-call.sh reminders|retention
set -eu
ENDPOINT="$1"
SECRET=$(grep '^CRON_SECRET=' /opt/logixa/.env | cut -d= -f2-)
PORT=$(grep '^APP_PORT=' /opt/logixa/.env | cut -d= -f2-)
curl -fsS -m 60 -X POST -H "Authorization: Bearer ${SECRET}" "http://127.0.0.1:${PORT:-3000}/api/cron/${ENDPOINT}"
echo
