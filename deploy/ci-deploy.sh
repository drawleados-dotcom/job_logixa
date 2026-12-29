#!/usr/bin/env bash
# Server side of the GitHub Actions pipeline (.github/workflows/deploy.yml and rollback.yml).
# Installed as /usr/local/sbin/logixa-deploy, the forced command of the pipeline's SSH key in
# /root/.ssh/authorized_keys, so that key can run nothing but this script. Each successful deploy
# installs the new version there; rollbacks leave it alone, so going back to an older commit can't
# take the pipeline's entry point away.
#
#   deploy <commit> <app digest> <tools digest>
#                    Release that commit with exactly the images CI tested (ghcr.io, pulled by their
#                    sha256 digests, which the pipeline resolved from CI's tags; each must carry CI's
#                    label for this commit's source tree). If they can't be pulled or don't match,
#                    the deploy stops before anything changes: images are never built here. Then
#                    sync the database if the schema changed, swap the app, and check that the
#                    running container is that image; if the new version doesn't report healthy,
#                    the previous one is put back automatically. A GitHub token is read from stdin
#                    to fetch the code and pull the images, and only commits already on the deploy
#                    branch are accepted, whatever the caller asks for. A commit older than the
#                    live one is refused, so re-running an old run can't undo newer releases.
#   rollback         Put the previous release back.
#   status           Show the running release and its image digests.
#
# Admins can run it on the server as well, e.g.  logixa-deploy status
# (`deploy` without a token uses the commits fetched by the last pipeline run, and images already on
# this server with those digests. To redeploy by hand, use Actions → Deploy → Run workflow.)
set -euo pipefail

ENTRY=/usr/local/sbin/logixa-deploy
APP_DIR=/opt/logixa
STATE=/var/lib/logixa
REPO=drawleados-dotcom/job_logixa
BRANCH=main
LOG=/var/log/logixa-deploy.log
REGISTRY=ghcr.io/drawleados-dotcom   # CI pushes logixa-app / logixa-tools here (tags sha-<commit>, <tree id>)
LABEL=com.drawlead.logixa   # CI sets it to the source tree id on every Logixa image; clean-up only ever touches these
KEEP=3                      # releases whose images are kept for manual rollback
MIN_FREE_GB=8               # a deploy needs this much free disk space, or it stops before changing anything

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { log "ERROR: $*"; exit 1; }
compose() { docker compose --project-directory "$APP_DIR" -f "$APP_DIR/docker-compose.yml" "$@"; }
image_id() { docker image inspect -f '{{.Id}}' "$1" 2>/dev/null || true; }

healthy() {  # the app answers /api/health with status ok (up to 90 s)
  local port
  port=$(sed -n 's/^APP_PORT=//p' "$APP_DIR/.env" | tr -d '"\r' | tail -n 1)
  for _ in $(seq 1 90); do
    if curl -fsS --max-time 5 "http://127.0.0.1:${port:-3000}/api/health" 2>/dev/null | grep -q '"status":"ok"'; then
      return 0
    fi
    sleep 1
  done
  return 1
}

fetch() {  # [token] — update the local copy of the deploy branch from GitHub
  local repo=$STATE/repo.git auth
  [ -d "$repo" ] || git init -q --bare "$repo"
  if [ -z "${1:-}" ]; then
    log "No GitHub token given: using the commits fetched last time"
    return
  fi
  # The token goes to git through the environment, never on a command line.
  auth=$(printf 'x-access-token:%s' "$1" | base64 -w0)
  GIT_TERMINAL_PROMPT=0 GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.https://github.com/.extraheader \
    GIT_CONFIG_VALUE_0="AUTHORIZATION: basic $auth" \
    git -C "$repo" fetch -q "https://github.com/$REPO.git" "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH"
}

pull_images() {  # <token> <tree> <tag> <app digest> <tools digest> — exactly the images CI tested
  # Called as a condition, where `set -e` doesn't apply: every step checks its own result.
  local token=$1 tree=$2 tag=$3 cfg out pid ok=0 ref label
  local app="$REGISTRY/logixa-app@$4" tools="$REGISTRY/logixa-tools@$5"
  if [ -n "$(image_id "$app")" ] && [ -n "$(image_id "$tools")" ]; then
    log "The tested images are already on this server"
  else
    [ -n "$token" ] || { log "No GitHub token to pull the tested images"; return 1; }
    log "Pulling the images CI tested: logixa-app@${4:7:12}…, logixa-tools@${5:7:12}…"
    cfg=$(mktemp -d) || return 1   # throwaway registry login: no credentials are left on the server
    if out=$(printf '%s\n' "$token" | DOCKER_CONFIG=$cfg docker login ghcr.io -u logixa-deploy --password-stdin 2>&1); then
      DOCKER_CONFIG=$cfg docker pull -q "$tools" > /dev/null &
      pid=$!
      DOCKER_CONFIG=$cfg docker pull -q "$app" > /dev/null && ok=1
      wait "$pid" || ok=0
    else
      log "Registry login failed: $out"
    fi
    rm -rf "$cfg"
    [ "$ok" = 1 ] || { log "Pulling the tested images failed"; return 1; }
  fi
  # A digest names the content exactly; the label says CI built it from this commit's source tree.
  for ref in "$app" "$tools"; do
    label=$(docker image inspect -f "{{index .Config.Labels \"$LABEL\"}}" "$ref" 2>/dev/null) || return 1
    if [ "$label" != "$tree" ]; then
      log "$ref was not built from this commit's source (tree ${tree:0:12}; the image says '${label:-nothing}')"
      return 1
    fi
  done
  # Local names for this release (the registry digests stay on the images, for `status`).
  docker tag "$app" "logixa-app:$tag" && docker tag "$tools" "logixa-tools:$tag"
}

schema_id() {  # <commit> — everything the database sync depends on; the sync is skipped while it's unchanged
  git -C "$STATE/repo.git" ls-tree "$1" -- prisma/schema.prisma scripts/db-indexes.mjs package.json package-lock.json |
    sha256sum | cut -c1-64
}

export_source() {  # <commit> <dir>
  rm -rf "$2" && mkdir -p "$2"
  git -C "$STATE/repo.git" archive "$1" | tar -x -C "$2"
}

sync_files() {  # <source dir> — compose file, deploy scripts and the code used by manual compose commands
  rsync -a --delete --exclude=/.env --exclude=/docker-compose.override.yml "$1"/ "$APP_DIR"/
  if ! cmp -s "$APP_DIR/deploy/logixa.cron" /etc/cron.d/logixa; then
    install -m 644 "$APP_DIR/deploy/logixa.cron" /etc/cron.d/logixa
  fi
}

running_app_image() {  # the image id of the running app container
  docker inspect -f '{{.Image}}' "$(compose ps -q app)" 2>/dev/null || true
}

swap_app() {  # <image tag> — point logixa-app:latest at it and recreate the app container
  docker tag "logixa-app:$1" logixa-app:latest
  compose up -d --no-deps --no-build --force-recreate app
}

restore_previous() {
  local prev running
  [ -n "$(image_id logixa-app:previous)" ] || die "there is no previous release to go back to"
  prev=$(cat "$STATE/previous" 2>/dev/null || true)
  if [ -n "$prev" ] && export_source "$prev" "$STATE/src-previous"; then
    sync_files "$STATE/src-previous"
  fi
  [ -z "$(image_id logixa-tools:previous)" ] || docker tag logixa-tools:previous logixa-tools:latest
  running=$(running_app_image)
  if [ "$running" = "$(image_id logixa-app:previous)" ]; then
    docker tag logixa-app:previous logixa-app:latest   # the app was never swapped
  else
    log "Starting the previous release"
    swap_app previous
    healthy || die "the previous release is not healthy either; check: cd $APP_DIR && docker compose logs app"
  fi
  if [ -n "$prev" ]; then echo "$prev" > "$STATE/current"; fi
  if [ -f "$STATE/previous-images" ]; then cp "$STATE/previous-images" "$STATE/current-images"; else rm -f "$STATE/current-images"; fi
  log "Back on the previous release ${prev:0:12}"
}

cleanup() {  # keep the newest $KEEP releases; only ever touches Logixa images
  local repo tag id ref keep
  for repo in logixa-app logixa-tools; do
    { docker image ls "$repo" --format '{{.Tag}}' | grep -E '^[0-9a-f]{12}$' || true; } | tail -n +$((KEEP + 1)) |
      while read -r tag; do docker rmi "$repo:$tag" > /dev/null 2>&1 || true; done
    # Each pull by digest also leaves a registry name (ghcr.io/…@sha256:…), which keeps the image on
    # disk after its tag is gone; `image prune` skips it. On 28 December 2026 the disk filled up and
    # took the database down. Drop the names of all images that no local tag (latest, previous, the kept releases) uses.
    keep=$(docker image ls "$repo" --format '{{.Tag}}' | while read -r tag; do image_id "$repo:$tag"; done)
    [ -n "$keep" ] || continue   # nothing to compare with: delete nothing
    { docker image ls "$REGISTRY/$repo" --digests --format '{{.Digest}}' | grep -E '^sha256:[0-9a-f]{64}$' || true; } | sort -u |
      while read -r id; do
        ref="$REGISTRY/$repo@$id"
        id=$(image_id "$ref")
        if [ -n "$id" ] && ! grep -qxF "$id" <<< "$keep"; then docker rmi "$ref" > /dev/null 2>&1 || true; fi
      done
  done
  docker image prune -f --filter "label=$LABEL" > /dev/null || true
}

free_gb() { df -Pk "$1" 2>/dev/null | awk 'NR == 2 { print int($4 / 1048576) }'; }

enough_space() {  # a full disk stops the database, so never start a release that could fill it
  local dir free
  for dir in /var/lib/docker "$APP_DIR"; do
    free=$(free_gb "$dir")
    if [ -z "$free" ]; then log "WARNING: could not read the free space of $dir"; continue; fi
    [ "$free" -ge "$MIN_FREE_GB" ] || { log "Only $free GB free at $dir (a deploy needs $MIN_FREE_GB GB)"; return 1; }
  done
}

remove_demo_old() {  # the previous version (`app-old`), retired in December 2026: its container and images
  # Runs after the release has succeeded and never fails it. Does nothing once they are gone. Only
  # touches that one service; its data was always the main app's, in volumes that are left alone.
  local ids images
  ids=$(docker ps -aq --filter label=com.docker.compose.project=logixa --filter label=com.docker.compose.service=app-old) || return 1
  if [ -n "$ids" ]; then
    # shellcheck disable=SC2086
    docker rm -f $ids > /dev/null || return 1
    log "Removed the old version's container (app-old)"
  fi
  images=$(docker image ls logixa-app-old --format '{{.Repository}}:{{.Tag}}') || return 1
  if [ -n "$images" ]; then
    # shellcheck disable=SC2086
    docker rmi $images > /dev/null || return 1
    log "Removed the old version's images"
  fi
}

deploy() {  # <commit> <app digest> <tools digest>
  local sha=${1:-} app_digest=${2:-} tools_digest=${3:-} token="" tag tree current schema app_id
  [[ $sha =~ ^[0-9a-f]{40}$ ]] || die "usage: deploy <full 40-character commit id> <app digest> <tools digest>"
  if ! [[ $app_digest =~ ^sha256:[0-9a-f]{64}$ && $tools_digest =~ ^sha256:[0-9a-f]{64}$ ]]; then
    die "deploy needs the sha256 digests of the images CI tested (the pipeline passes them); images are never built here"
  fi
  [ -t 0 ] || IFS= read -r -t 10 token || true

  if ! enough_space; then
    log "Removing old images to make room"
    cleanup
    enough_space || die "the server's disk is nearly full; nothing was changed. Free some space (df -h; docker system df), then deploy again"
  fi

  fetch "$token"
  git -C "$STATE/repo.git" merge-base --is-ancestor "$sha" "refs/remotes/origin/$BRANCH" 2> /dev/null ||
    die "commit $sha is not on $BRANCH; refusing to deploy it"

  tag=${sha:0:12}
  tree=$(git -C "$STATE/repo.git" rev-parse "$sha^{tree}")
  current=$(cat "$STATE/current" 2>/dev/null || true)
  # Re-running an old workflow run would put an old version back over a newer one. Going back is done
  # with `rollback`, or with a revert on the branch.
  if [ -n "$current" ] && [ "$current" != "$sha" ] &&
    git -C "$STATE/repo.git" merge-base --is-ancestor "$sha" "$current" 2> /dev/null; then
    die "$tag is older than the version that is live (${current:0:12}), which already contains it; nothing was changed"
  fi
  log "Deploying $tag (running now: ${current:0:12})"

  export_source "$sha" "$STATE/src"
  # The running app is not touched until both tested images are here and verified.
  pull_images "$token" "$tree" "$tag" "$app_digest" "$tools_digest" ||
    die "the tested images for $tag could not be pulled or verified; nothing was changed (still running ${current:0:12})"
  app_id=$(image_id "$REGISTRY/logixa-app@$app_digest")
  # `migrate` and `app` have a `build:` section in docker-compose.yml, and compose builds an image
  # that is missing. The release's names must be present and be the tested images, so nothing can
  # be built here. Checked before anything changes.
  [ -n "$app_id" ] && [ "$(image_id "logixa-app:$tag")" = "$app_id" ] &&
    [ "$(image_id "logixa-tools:$tag")" = "$(image_id "$REGISTRY/logixa-tools@$tools_digest")" ] ||
    die "the release's images are not the tested ones; nothing was changed (still running ${current:0:12})"

  if [ "$current" != "$sha" ]; then  # remember what is running, for rollbacks
    [ -z "$(image_id logixa-app:latest)" ] || docker tag logixa-app:latest logixa-app:previous
    [ -z "$(image_id logixa-tools:latest)" ] || docker tag logixa-tools:latest logixa-tools:previous
    if [ -n "$current" ]; then echo "$current" > "$STATE/previous"; else rm -f "$STATE/previous"; fi
    if [ -f "$STATE/current-images" ]; then cp "$STATE/current-images" "$STATE/previous-images"; else rm -f "$STATE/previous-images"; fi
  fi

  sync_files "$STATE/src"
  docker tag "logixa-tools:$tag" logixa-tools:latest
  schema=$(schema_id "$sha")
  if [ "$schema" = "$(cat "$STATE/db-synced" 2>/dev/null || true)" ]; then
    log "Database schema unchanged since the last sync; skipping it"
  else
    log "Syncing database collections and indexes"
    if ! compose run --rm -T migrate; then
      [ "$current" = "$sha" ] || restore_previous
      die "the database sync failed; the app was left on the previous release"
    fi
    echo "$schema" > "$STATE/db-synced"
  fi

  log "Starting the new app container"
  swap_app "$tag"
  if [ "$(running_app_image)" != "$app_id" ]; then
    [ "$current" = "$sha" ] || restore_previous
    die "the app container is not running the tested image logixa-app@$app_digest"
  fi
  if ! healthy; then
    log "The new version did not report healthy. Its last log lines:"
    compose logs --no-color --tail 60 app || true
    [ "$current" = "$sha" ] || restore_previous
    die "deploy of $tag failed its health check"
  fi

  echo "$sha" > "$STATE/current"
  printf 'commit=%s\napp=%s\ntools=%s\n' "$sha" "$app_digest" "$tools_digest" > "$STATE/current-images"
  # Atomic replace (install writes a new file), so a deploy still reading the old one is unaffected.
  install -m 755 "$APP_DIR/deploy/ci-deploy.sh" "$ENTRY"
  log "Deployed $tag in ${SECONDS}s: logixa-app@$app_digest, logixa-tools@$tools_digest"
  remove_demo_old || log "WARNING: the old version (app-old) was not removed (the release itself is fine)"
  # Old images are removed after the pipeline has its answer, since deleting gigabytes of layers can
  # take a while. The job keeps the deploy lock (fd 9), so the next deploy waits for it, and writes
  # straight to the log file rather than the SSH session, so the session can close right away.
  ( trap '' HUP; cleanup; log "Removed old images" ) < /dev/null >> "$LOG" 2>&1 &
}

status() {
  echo "running:  $(cat "$STATE/current" 2>/dev/null || echo unknown)"
  echo "previous: $(cat "$STATE/previous" 2>/dev/null || echo none)"
  echo "images:"
  sed 's/^/  /' "$STATE/current-images" 2>/dev/null || echo "  unknown (deployed before digests were recorded)"
  compose ps
  docker image ls --filter 'reference=logixa-*'
}

main() {
  umask 022
  # Over SSH the command comes from the pipeline; on the server, from the arguments.
  if [ -n "${SSH_ORIGINAL_COMMAND:-}" ]; then
    set -f
    # shellcheck disable=SC2086
    set -- $SSH_ORIGINAL_COMMAND
    set +f
  fi
  mkdir -p "$STATE"
  case "${1:-}" in
    status) status ;;
    deploy | rollback)
      exec 9> "$STATE/deploy.lock"
      flock -w 1800 9 || die "another deploy is still running"
      exec > >(tee -a "$LOG") 2>&1
      echo "===== $(date -Is) $1 ${2:-}"
      if [ "$1" = deploy ]; then deploy "${2:-}" "${3:-}" "${4:-}"; else restore_previous; fi
      ;;
    *)
      echo "usage: logixa-deploy deploy <commit> <app digest> <tools digest> | rollback | status" >&2
      exit 2
      ;;
  esac
}

# Everything runs inside main(), which bash reads in full before starting, so it is safe for a
# deploy to replace this file while it runs.
main "$@"
exit
