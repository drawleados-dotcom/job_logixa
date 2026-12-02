#!/usr/bin/env bash
# Server side of the GitHub Actions pipeline (.github/workflows/deploy.yml and rollback.yml).
# Installed as /usr/local/sbin/logixa-deploy, the forced command of the pipeline's SSH key in
# /root/.ssh/authorized_keys, so that key can run nothing but this script. Each successful deploy
# installs the new version there; rollbacks leave it alone, so going back to an older commit can't
# take the pipeline's entry point away.
#
#   deploy <commit>  Release that commit: pull the images CI built and tested from its source tree
#                    (ghcr.io, tagged with the tree id; built here instead if there are none), sync
#                    the database if the schema changed, swap the app; if the new version doesn't
#                    report healthy, the previous one is put back automatically. A GitHub token is
#                    read from stdin to fetch the code and pull the images, and only commits already
#                    on the deploy branch are accepted, whatever the caller asks for.
#   rollback         Put the previous release back.
#   status           Show the running release.
#
# Admins can run it on the server as well, e.g.  logixa-deploy status
# (`deploy` without a token uses the commits fetched by the last pipeline run.)
set -euo pipefail

ENTRY=/usr/local/sbin/logixa-deploy
APP_DIR=/opt/logixa
STATE=/var/lib/logixa
REPO=drawleados-dotcom/job_logixa
BRANCH=main
LOG=/var/log/logixa-deploy.log
REGISTRY=ghcr.io/drawleados-dotcom   # CI pushes logixa-app / logixa-tools here, tagged <tree id>
LABEL=com.drawlead.logixa   # set on every Logixa image (built here or by CI); clean-up only ever touches these
KEEP=3                      # releases whose images are kept for manual rollback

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

pull_images() {  # <token> <tree> <tag> — the images CI built and tested from this source tree
  # Called as a condition, where `set -e` doesn't apply: every step checks its own result.
  local token=$1 tree=$2 tag=$3 cfg out pid ok=0
  local app="$REGISTRY/logixa-app:$tree" tools="$REGISTRY/logixa-tools:$tree"
  [ -n "$token" ] || return 1
  log "Pulling the images CI built and tested from this source (tree ${tree:0:12})"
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
  [ "$ok" = 1 ] || return 1
  docker tag "$app" "logixa-app:$tag" && docker tag "$tools" "logixa-tools:$tag" || return 1
  docker rmi "$app" "$tools" > /dev/null || true   # drops the registry names; the images stay as logixa-*:<tag>
}

build_images() {  # <source dir> <commit> <tag> — fallback when CI has no images for this source
  docker build --progress=plain --target tools --label "$LABEL=$2" -t "logixa-tools:$3" "$1"
  docker build --progress=plain --label "$LABEL=$2" -t "logixa-app:$3" "$1"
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
  running=$(docker inspect -f '{{.Image}}' "$(compose ps -q app)" 2>/dev/null || true)
  if [ "$running" = "$(image_id logixa-app:previous)" ]; then
    docker tag logixa-app:previous logixa-app:latest   # the app was never swapped
  else
    log "Starting the previous release"
    swap_app previous
    healthy || die "the previous release is not healthy either; check: cd $APP_DIR && docker compose logs app"
  fi
  if [ -n "$prev" ]; then echo "$prev" > "$STATE/current"; fi
  log "Back on the previous release ${prev:0:12}"
}

cleanup() {  # keep the newest $KEEP releases; never touches images that weren't built here
  local repo tag
  for repo in logixa-app logixa-tools; do
    { docker image ls "$repo" --format '{{.Tag}}' | grep -E '^[0-9a-f]{12}$' || true; } | tail -n +$((KEEP + 1)) |
      while read -r tag; do docker rmi "$repo:$tag" > /dev/null 2>&1 || true; done
  done
  docker image prune -f --filter "label=$LABEL" > /dev/null || true
}

demo_old() {  # <token> — the previous version at /demo-old (`app-old` in docker-compose.yml)
  # Runs after the release has succeeded and never fails it. The image is the one CI built and
  # tested from the `demo-old` branch, named by its source tree id in deploy/demo-old.tree.
  local token=$1 tree want cfg ok=0
  tree=$(tr -d ' \r\n' < "$APP_DIR/deploy/demo-old.tree" 2>/dev/null || true)
  if ! [[ $tree =~ ^[0-9a-f]{40}$ ]]; then
    log "deploy/demo-old.tree names no image; /demo-old left as it is"
    return 0
  fi
  want="logixa-app-old:${tree:0:12}"
  if [ -z "$(image_id "$want")" ]; then
    [ -n "$token" ] || { log "No GitHub token to pull the /demo-old image"; return 1; }
    log "Pulling the /demo-old image (tree ${tree:0:12})"
    cfg=$(mktemp -d) || return 1
    if printf '%s\n' "$token" | DOCKER_CONFIG=$cfg docker login ghcr.io -u logixa-deploy --password-stdin > /dev/null 2>&1 &&
      DOCKER_CONFIG=$cfg docker pull -q "$REGISTRY/logixa-app:$tree" > /dev/null &&
      docker tag "$REGISTRY/logixa-app:$tree" "$want"; then
      ok=1
      docker rmi "$REGISTRY/logixa-app:$tree" > /dev/null 2>&1 || true
    fi
    rm -rf "$cfg"
    [ "$ok" = 1 ] || { log "Could not pull $REGISTRY/logixa-app:$tree (has CI on the demo-old branch passed?)"; return 1; }
  fi
  docker tag "$want" logixa-app-old:latest || return 1
  # Recreated only when the image changed.
  compose --profile demo-old up -d --no-deps app-old || return 1
  log "/demo-old is running ${tree:0:12}"
}

deploy() {  # <commit>
  local sha=${1:-} token="" tag tree current schema
  [[ $sha =~ ^[0-9a-f]{40}$ ]] || die "usage: deploy <full 40-character commit id>"
  [ -t 0 ] || IFS= read -r -t 10 token || true

  fetch "$token"
  git -C "$STATE/repo.git" merge-base --is-ancestor "$sha" "refs/remotes/origin/$BRANCH" 2> /dev/null ||
    die "commit $sha is not on $BRANCH; refusing to deploy it"

  tag=${sha:0:12}
  tree=$(git -C "$STATE/repo.git" rev-parse "$sha^{tree}")
  current=$(cat "$STATE/current" 2>/dev/null || true)
  log "Deploying $tag (running now: ${current:0:12})"

  export_source "$sha" "$STATE/src"
  # The running app is not touched until both images are here.
  if [ -n "$(image_id "logixa-app:$tag")" ] && [ -n "$(image_id "logixa-tools:$tag")" ]; then
    log "Using the images already on this server for $tag"
  elif pull_images "$token" "$tree" "$tag"; then
    log "Pulled"
  else
    log "No tested images in $REGISTRY for this source: building them here instead (takes minutes)"
    build_images "$STATE/src" "$sha" "$tag"
  fi

  if [ "$current" != "$sha" ]; then  # remember what is running, for rollbacks
    [ -z "$(image_id logixa-app:latest)" ] || docker tag logixa-app:latest logixa-app:previous
    [ -z "$(image_id logixa-tools:latest)" ] || docker tag logixa-tools:latest logixa-tools:previous
    if [ -n "$current" ]; then echo "$current" > "$STATE/previous"; else rm -f "$STATE/previous"; fi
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
  if ! healthy; then
    log "The new version did not report healthy. Its last log lines:"
    compose logs --no-color --tail 60 app || true
    [ "$current" = "$sha" ] || restore_previous
    die "deploy of $tag failed its health check"
  fi

  echo "$sha" > "$STATE/current"
  # Atomic replace (install writes a new file), so a deploy still reading the old one is unaffected.
  install -m 755 "$APP_DIR/deploy/ci-deploy.sh" "$ENTRY"
  log "Deployed $tag in ${SECONDS}s"
  demo_old "$token" || log "WARNING: /demo-old was not updated (the release itself is fine)"
  # Old images are removed after the pipeline has its answer, since deleting gigabytes of layers can
  # take a while. The job keeps the deploy lock (fd 9), so the next deploy waits for it, and writes
  # straight to the log file rather than the SSH session, so the session can close right away.
  ( trap '' HUP; cleanup; log "Removed old images" ) < /dev/null >> "$LOG" 2>&1 &
}

status() {
  echo "running:  $(cat "$STATE/current" 2>/dev/null || echo unknown)"
  echo "previous: $(cat "$STATE/previous" 2>/dev/null || echo none)"
  compose --profile demo-old ps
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
      if [ "$1" = deploy ]; then deploy "${2:-}"; else restore_previous; fi
      ;;
    *)
      echo "usage: logixa-deploy deploy <commit> | rollback | status" >&2
      exit 2
      ;;
  esac
}

# Everything runs inside main(), which bash reads in full before starting, so it is safe for a
# deploy to replace this file while it runs.
main "$@"
exit
