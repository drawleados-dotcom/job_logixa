#!/usr/bin/env bash
# Smoke-tests the production build the way the Docker image runs it: the standalone server is copied
# out of the project folder (so nothing missing from Next's file trace is quietly picked up from
# ./node_modules), the demo data is loaded into a new, empty database, and every page of every
# portal is requested by scripts/smoke-pages.ts. For a local `npm run build`; CI smoke-tests the
# release image itself instead (scripts/ci-smoke-image.sh).
#
#   DATABASE_URL='mongodb://127.0.0.1:27017/logixa_smoke?replicaSet=rs0' APP_SECRET=<32+ chars> scripts/ci-smoke.sh
#
# Nothing is deleted: the seed refuses a database that already has data, so use a new name each run.
set -euo pipefail

: "${DATABASE_URL:?set DATABASE_URL to a new, empty database}"
: "${APP_SECRET:?set APP_SECRET (at least 32 characters)}"
[ -f .next/standalone/server.js ] || { echo "Run 'npm run build' first" >&2; exit 1; }

PORT=${SMOKE_PORT:-3123}
WORK=$(mktemp -d)
APP="$WORK/app"
export STORAGE_DIR="$WORK/storage"
mkdir -p "$APP" "$STORAGE_DIR"

# Same layout as the Dockerfile's runtime stage
cp -R .next/standalone/. "$APP/"
cp -R .next/static "$APP/.next/static"
cp -R public "$APP/public"
mkdir -p "$APP/node_modules"
cp -R node_modules/.prisma node_modules/@prisma "$APP/node_modules/"

echo "Loading demo data into the empty database"
npm run --silent db:push
npm run --silent db:seed

echo "Starting the standalone server on port $PORT"
(cd "$APP" && NODE_ENV=production PORT=$PORT HOSTNAME=127.0.0.1 APP_URL="http://127.0.0.1:$PORT" exec node server.js) > "$WORK/server.log" 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null || true' EXIT

for _ in $(seq 1 30); do
  curl -fsS "http://127.0.0.1:$PORT/api/health" > /dev/null 2>&1 && break
  if ! kill -0 $SERVER 2>/dev/null; then cat "$WORK/server.log"; echo "The server exited during start-up" >&2; exit 1; fi
  sleep 2
done

if ! BASE_URL="http://127.0.0.1:$PORT" npm run --silent smoke; then
  echo "----- server log (last 100 lines) -----"
  tail -n 100 "$WORK/server.log"
  exit 1
fi
