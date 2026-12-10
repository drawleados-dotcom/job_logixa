#!/usr/bin/env bash
# Smoke-tests the release images themselves: the exact logixa-app image that production will run
# (pinned by digest), started the way docker-compose.yml starts it, with the demo data loaded by the
# matching logixa-tools image into a new, empty database; then every page of every portal is
# requested by scripts/smoke-pages.ts (run from the tools image). Used by the Deploy workflow (job `smoke`).
#
#   ci-smoke-image.sh <app image@sha256:…> <tools image@sha256:…>
#
# Needs MongoDB as a replica set on 127.0.0.1:27017 (.github/scripts/start-mongo.sh) and Docker.
# scripts/ci-smoke.sh does the same against a local `npm run build`, without Docker.
set -euo pipefail

APP_IMAGE=${1:?usage: ci-smoke-image.sh <app image> <tools image>}
TOOLS_IMAGE=${2:?usage: ci-smoke-image.sh <app image> <tools image>}
DB=${SMOKE_DATABASE_URL:-mongodb://127.0.0.1:27017/logixa_smoke?replicaSet=rs0}
SECRET=ci-smoke-only-secret-0123456789abcdef
PORT=${SMOKE_PORT:-3123}
NAME=logixa-smoke-app

STORAGE=$(mktemp -d)
chmod 777 "$STORAGE"
trap 'docker rm -f "$NAME" > /dev/null 2>&1 || true' EXIT

# Same settings for both images; host networking reaches MongoDB on 127.0.0.1.
common=(--network host -e "DATABASE_URL=$DB" -e "APP_SECRET=$SECRET" -e STORAGE_DIR=/app/storage -v "$STORAGE:/app/storage")

echo "Loading demo data into the empty database (logixa-tools)"
# Files are handed to the app's user (uid 1001), as the compose `seed` job does.
docker run --rm "${common[@]}" "$TOOLS_IMAGE" \
  sh -c 'npm run --silent db:push && npm run --silent db:seed && chown -R 1001:1001 /app/storage'

echo "Starting the release image on port $PORT"
docker run -d --name "$NAME" "${common[@]}" \
  -e PORT="$PORT" -e HOSTNAME=127.0.0.1 -e APP_URL="http://127.0.0.1:$PORT" "$APP_IMAGE" > /dev/null

# The container must be running exactly the image that was asked for.
want=$(docker image inspect -f '{{.Id}}' "$APP_IMAGE")
got=$(docker inspect -f '{{.Image}}' "$NAME")
[ "$want" = "$got" ] || { echo "The smoke container runs $got, not $APP_IMAGE ($want)" >&2; exit 1; }

for _ in $(seq 1 45); do
  curl -fsS "http://127.0.0.1:$PORT/api/health" > /dev/null 2>&1 && break
  if [ "$(docker inspect -f '{{.State.Running}}' "$NAME")" != true ]; then
    docker logs --tail 100 "$NAME"
    echo "The app container exited during start-up" >&2
    exit 1
  fi
  sleep 2
done
curl -fsS "http://127.0.0.1:$PORT/api/health" | grep -q '"status":"ok"' || {
  docker logs --tail 100 "$NAME"
  echo "The app never reported healthy" >&2
  exit 1
}

echo "Requesting every page"
if ! docker run --rm "${common[@]}" -e BASE_URL="http://127.0.0.1:$PORT" "$TOOLS_IMAGE" npm run --silent smoke; then
  echo "----- app log (last 100 lines) -----"
  docker logs --tail 100 "$NAME"
  exit 1
fi
