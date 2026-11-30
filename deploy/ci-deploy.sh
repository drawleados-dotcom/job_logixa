#!/usr/bin/env bash
# Server side of the GitHub Actions pipeline (.github/workflows/deploy.yml and rollback.yml).
# Installed as /usr/local/sbin/logixa-deploy, the forced command of the pipeline's SSH key in
# /root/.ssh/authorized_keys, so that key can run nothing but this script. Each successful deploy
# installs the new version there; rollbacks leave it alone, so going back to an older commit can't
# take the pipeline's entry point away.
#
#   deploy <commit>  Build that commit, sync the database, swap the app; if the new version doesn't
#                    report healthy, the previous one is put back automatically. A GitHub token is
#                    read from stdin to fetch the code, and only commits already on the deploy branch
#                    are accepted, whatever the caller asks for.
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
LABEL=com.drawlead.logixa   # set on every image built here; clean-up only ever touches these
KEEP=3                      # releases whose images are kept for manual rollback

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { log "ERROR: $*"; exit 1; }
compose() { docker compose --project-directory "$APP_DIR" -f "$APP_DIR/docker-compose.yml" "$@"; }
image_id() { docker image inspect -f '{{.Id}}' "$1" 2>/dev/null || true; }

healthy() {  # the app answers /api/health with status ok (up to 90 s)
  local port
  port=$(sed -n 's/^APP_PORT=//p' "$APP_DIR/.env" | tr -d '"\r' | tail -n 1)
  for _ in $(seq 1 45); do
    if curl -fsS --max-time 5 "http://127.0.0.1:${port:-3000}/api/health" 2>/dev/null | grep -q '"status":"ok"'; then
      return 0
    fi
    sleep 2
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

deploy() {  # <commit>
  local sha=${1:-} token="" tag current
  [[ $sha =~ ^[0-9a-f]{40}$ ]] || die "usage: deploy <full 40-character commit id>"
  [ -t 0 ] || IFS= read -r -t 10 token || true

  fetch "$token"
  git -C "$STATE/repo.git" merge-base --is-ancestor "$sha" "refs/remotes/origin/$BRANCH" 2> /dev/null ||
    die "commit $sha is not on $BRANCH; refusing to deploy it"

  tag=${sha:0:12}
  current=$(cat "$STATE/current" 2>/dev/null || true)
  log "Deploying $tag (running now: ${current:0:12})"

  export_source "$sha" "$STATE/src"
  log "Building images; the running app is not touched until they are ready"
  docker build --progress=plain --target build --label "$LABEL=$sha" -t "logixa-tools:$tag" "$STATE/src"
  docker build --progress=plain --label "$LABEL=$sha" -t "logixa-app:$tag" "$STATE/src"

  if [ "$current" != "$sha" ]; then  # remember what is running, for rollbacks
    [ -z "$(image_id logixa-app:latest)" ] || docker tag logixa-app:latest logixa-app:previous
    [ -z "$(image_id logixa-tools:latest)" ] || docker tag logixa-tools:latest logixa-tools:previous
    if [ -n "$current" ]; then echo "$current" > "$STATE/previous"; else rm -f "$STATE/previous"; fi
  fi

  sync_files "$STATE/src"
  docker tag "logixa-tools:$tag" logixa-tools:latest
  log "Syncing database collections and indexes"
  if ! compose run --rm -T migrate; then
    [ "$current" = "$sha" ] || restore_previous
    die "the database sync failed; the app was left on the previous release"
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
  cleanup
  log "Deployed $tag"
}

status() {
  echo "running:  $(cat "$STATE/current" 2>/dev/null || echo unknown)"
  echo "previous: $(cat "$STATE/previous" 2>/dev/null || echo none)"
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
