#!/usr/bin/env bash
# Tests deploy/ci-deploy.sh's `deploy` against a fake Docker, registry and compose (no server needed):
# the tested images go live; a registry outage, a wrong image, a missing digest, a commit off main
# or one older than the live version change nothing; an unhealthy release or a container on the wrong image rolls back by itself.
# Run by CI (job `checks`):  bash deploy/ci-deploy.test.sh
set -uo pipefail
SCRIPT=${1:-$(dirname "$0")/ci-deploy.sh}
T=$(mktemp -d)
src=$(sed '$d' "$SCRIPT" | sed '$d')   # drop the trailing `main "$@"` and `exit`
SHA=1111111111111111111111111111111111111111
OLD=2222222222222222222222222222222222222222
TREE=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
APPD=sha256:$(printf 'a%.0s' {1..64})
TOOLD=sha256:$(printf 'b%.0s' {1..64})
pass=0; fail=0
check() { if eval "$2"; then echo "  ok   $1"; pass=$((pass+1)); else echo "  FAIL $1"; fail=$((fail+1)); fi; }

setup() {  # fresh fake world: previous release OLD running image id:old
  rm -rf "$T/w"; F=$T/w; mkdir -p "$F/reg" "$F/img" "$F/lab" "$F/state" "$F/app/deploy"
  echo "id:newapp $TREE" > "$F/reg/logixa-app@$APPD"
  echo "id:newtools $TREE" > "$F/reg/logixa-tools@$TOOLD"
  echo id:old > "$F/img/logixa-app:latest"; echo id:oldtools > "$F/img/logixa-tools:latest"
  echo id:old > "$F/container"
  echo "$OLD" > "$F/state/current"
  printf 'commit=%s\napp=sha256:old\ntools=sha256:oldtools\n' "$OLD" > "$F/state/current-images"
  echo '#new script' > "$F/app/deploy/ci-deploy.sh"
  echo 50 > "$F/free"
  export F FAKE_HEALTHY=1 FAKE_NO_SWAP=0 FAKE_REGISTRY_DOWN=0
  unset FAKE_TOKEN
}

run_deploy() {  # <args…> — in a subshell, like one invocation of logixa-deploy
  (
    eval "$src"
    STATE=$F/state APP_DIR=$F/app ENTRY=$F/entry LOG=$F/log REGISTRY=ghcr.io/x
    key() { echo "${1#ghcr.io/x/}" | tr '/' '_'; }
    docker() {
      case "$1" in
        login) cat > /dev/null; return 0 ;;
        pull) local r; r=$(key "$3"); [ "$FAKE_REGISTRY_DOWN" = 0 ] && [ -f "$F/reg/$r" ] || return 1
              read -r id lab < "$F/reg/$r"; echo "$id" > "$F/img/$r"; echo "$lab" > "$F/lab/$id" ;;
        tag) local s d; s=$(key "$2"); d=$(key "$3"); [ -f "$F/img/$s" ] || return 1
             # FAKE_STALE_TOOLS: the release's tools name keeps pointing at an old image
             [ "${FAKE_STALE_TOOLS:-0}" = 1 ] && [[ $d == logixa-tools:1111* ]] && return 0
             cp "$F/img/$s" "$F/img/$d" ;;
        image)
          case "$2" in
            inspect) local fmt=$4 r id; r=$(key "$5"); [ -f "$F/img/$r" ] || return 1; id=$(cat "$F/img/$r")
                     if [[ $fmt == *Labels* ]]; then cat "$F/lab/$id" 2>/dev/null || echo ""; else echo "$id"; fi ;;
            *) return 0 ;;
          esac ;;
        inspect) cat "$F/container" ;;
        compose) shift; while [[ $1 == --* || $1 == -f ]]; do shift 2; done
          case "$1" in
            ps) echo cid ;;
            up) [ "$FAKE_NO_SWAP" = 1 ] || cp "$F/img/logixa-app:latest" "$F/container" ;;
            run|logs) return 0 ;;
          esac ;;
        rmi) return 0 ;;
      esac
    }
    # Only commit 3333… is "not on main"; FAKE_OLDER: the commit is an ancestor of the live one.
    git() { case "$*" in *merge-base*refs/remotes*) [[ $* != *3333* ]] ;; *merge-base*) [ "${FAKE_OLDER:-0}" = 1 ] ;; *rev-parse*) echo "$TREE" ;; *) return 0 ;; esac; }
    fetch() { :; }; export_source() { :; }; sync_files() { :; }; schema_id() { echo same; }
    remove_demo_old() { return 0; }; cleanup() { echo CLEANED; [ "${FAKE_CLEAN_FREES:-0}" = 0 ] || echo 50 > "$F/free"; }
    free_gb() { cat "$F/free"; }
    healthy() { [ "$FAKE_HEALTHY" = 1 ] && [ "$(cat "$F/container")" != id:broken ]; }
    install() { cp "$3" "$4"; }
    deploy "$@" <<< "${FAKE_TOKEN-tok}"
  ) > "$F/out" 2>&1
}

echo "1. tested images pull, verify and go live"
setup; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?
check "exit 0" '[ $rc = 0 ]'
check "container runs the tested app image" '[ "$(cat $F/container)" = id:newapp ]'
check "current = new commit" '[ "$(cat $F/state/current)" = $SHA ]'
check "digests recorded" 'grep -qx "app=$APPD" $F/state/current-images && grep -qx "tools=$TOOLD" $F/state/current-images'
check "previous = old commit, old digests kept" '[ "$(cat $F/state/previous)" = $OLD ] && grep -qx "app=sha256:old" $F/state/previous-images'
check "old image kept as previous" '[ "$(cat $F/img/logixa-app:previous)" = id:old ]'
check "new script installed" '[ -f $F/entry ]'

echo "2. registry unreachable: fails, nothing changes"
setup; FAKE_REGISTRY_DOWN=1; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?
check "exit non-zero" '[ $rc != 0 ]'
check "says nothing was changed" 'grep -q "nothing was changed" $F/out'
check "still running the old image" '[ "$(cat $F/container)" = id:old ] && [ "$(cat $F/img/logixa-app:latest)" = id:old ]'
check "current/records untouched" '[ "$(cat $F/state/current)" = $OLD ] && grep -qx "app=sha256:old" $F/state/current-images && [ ! -f $F/state/previous ]'
check "no build attempted" '! grep -qi "build" $F/out'

echo "3. image with the wrong label (not built from this source): refused"
setup; echo "id:evil bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" > "$F/reg/logixa-app@$APPD"; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?
check "exit non-zero" '[ $rc != 0 ]'
check "explains the label" 'grep -q "was not built from this commit" $F/out'
check "still running the old image" '[ "$(cat $F/container)" = id:old ] && [ "$(cat $F/state/current)" = $OLD ]'

echo "4. new version unhealthy: automatic rollback"
setup; echo "id:broken $TREE" > "$F/reg/logixa-app@$APPD"; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?
check "exit non-zero" '[ $rc != 0 ]'
check "health check failure reported" 'grep -q "failed its health check" $F/out'
check "back on the old image" '[ "$(cat $F/container)" = id:old ]'
check "current back to old commit + digests" '[ "$(cat $F/state/current)" = $OLD ] && grep -qx "app=sha256:old" $F/state/current-images'
check "new script NOT installed" '[ ! -f $F/entry ]'

echo "5. container not running the tested image: rollback"
setup; FAKE_NO_SWAP=1; echo id:other > "$F/container"; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?
check "exit non-zero" '[ $rc != 0 ]'
check "explains the mismatch" 'grep -q "not running the tested image" $F/out'
check "current stays old" '[ "$(cat $F/state/current)" = $OLD ]'

echo "6. no digests (old-style call): refused, never builds"
setup; run_deploy "$SHA"; rc=$?
check "exit non-zero" '[ $rc != 0 ]'
check "asks for digests" 'grep -q "needs the sha256 digests" $F/out'
check "nothing changed" '[ "$(cat $F/container)" = id:old ] && [ "$(cat $F/state/current)" = $OLD ]'

echo "7. commit not on main: refused"
setup; run_deploy 3333333333333333333333333333333333333333 "$APPD" "$TOOLD"; rc=$?
check "exit non-zero" '[ $rc != 0 ]'
check "refuses" 'grep -q "is not on main" $F/out'

echo "8. images already on the server, no token: no pull needed"
setup; run_deploy "$SHA" "$APPD" "$TOOLD"; FAKE_REGISTRY_DOWN=1; FAKE_TOKEN=; echo "$OLD" > "$F/state/current"; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?
check "exit 0" '[ $rc = 0 ]'
check "used local images" 'grep -q "already on this server" $F/out'

echo "9. a stale local image under the release's name: refused before anything changes"
setup; echo id:stale > "$F/img/logixa-tools:111111111111"; FAKE_STALE_TOOLS=1; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?; FAKE_STALE_TOOLS=0
check "exit non-zero" '[ $rc != 0 ]'
check "explains" 'grep -q "not the tested ones" $F/out'
check "nothing changed" '[ "$(cat $F/container)" = id:old ] && [ "$(cat $F/img/logixa-tools:latest)" = id:oldtools ] && [ ! -f $F/state/previous ]'

echo "10. a commit older than the live one (an old run started again): refused, nothing changes"
setup; FAKE_OLDER=1; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?
check "exit non-zero" '[ $rc != 0 ]'
check "explains" 'grep -q "is older than the version that is live" $F/out'
check "nothing changed" '[ "$(cat $F/container)" = id:old ] && [ "$(cat $F/state/current)" = $OLD ] && [ ! -f $F/state/previous ]'
echo "11. the live commit itself can be released again"
echo "$SHA" > "$F/state/current"; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?; FAKE_OLDER=0
check "exit 0" '[ $rc = 0 ]'

echo "12. disk nearly full, and removing old images doesn't help: refused, nothing changes"
setup; echo 3 > "$F/free"; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?
check "exit non-zero" '[ $rc != 0 ]'
check "tried to make room, and explains" 'grep -q CLEANED $F/out && grep -q "disk is nearly full; nothing was changed" $F/out'
check "nothing changed" '[ "$(cat $F/container)" = id:old ] && [ "$(cat $F/state/current)" = $OLD ] && [ ! -f $F/state/previous ]'
echo "13. disk nearly full, and removing old images makes room: goes live"
setup; echo 3 > "$F/free"; FAKE_CLEAN_FREES=1; run_deploy "$SHA" "$APPD" "$TOOLD"; rc=$?; FAKE_CLEAN_FREES=0
check "exit 0 on the new image" '[ $rc = 0 ] && [ "$(cat $F/container)" = id:newapp ]'

echo "14. clean-up: old releases go, with their registry names; the live, previous and newest 3 stay"
# One file per image name, holding its id; release N is id:N (newest first). The live one is 5, as after a revert.
C=$T/c
fake_images() {
  rm -rf "$C"; mkdir -p "$C"; local n repo
  for repo in logixa-app logixa-tools; do
    for n in 1 2 3 4 5 6 7 8 9; do
      echo "id:$n" > "$C/ghcr.io_x_$repo@sha256:$(printf "$n%.0s" {1..64})"
      [ "$n" -gt 6 ] || echo "id:$n" > "$C/$repo:$(printf "$n%.0s" {1..12})"
    done
    echo id:5 > "$C/$repo:latest"; echo id:2 > "$C/$repo:previous"
  done
  echo id:9 > "$C/postgres:16"
}
run_cleanup() {
  (
    eval "$src"
    REGISTRY=ghcr.io/x
    docker() {
      case "$1 $2" in
        "image ls") local p; p=$(echo "$3" | tr / _)
          if [ "$4" = --digests ]; then (cd "$C" && ls | sed -n "s/^$p@//p"); else (cd "$C" && ls | sed -n "s/^$p://p" | sort); fi ;;
        "image inspect") cat "$C/$(echo "$5" | tr / _)" 2>/dev/null ;;
        "image prune") return 0 ;;
        rmi\ *) rm "$C/$(echo "$2" | tr / _)" ;;
      esac
    }
    cleanup
  ) > "$T/cout" 2>&1
}
left() { (cd "$C" && ls | sed -n "s/^ghcr.io_x_$1@sha256:\(.\).*/\1/p" | tr -d '\n'); }
fake_images; run_cleanup; rc=$?
check "exit 0" '[ $rc = 0 ]'
check "registry names left: newest 3, previous (2) and live (5)" '[ "$(left logixa-app)" = 1235 ] && [ "$(left logixa-tools)" = 1235 ]'
check "live and previous tags stay" '[ -f $C/logixa-app:latest ] && [ -f $C/logixa-app:previous ]'
check "other images untouched" '[ -f $C/postgres:16 ]'
run_cleanup; check "a second run removes nothing more" '[ "$(left logixa-app)" = 1235 ]'
fake_images; rm "$C"/logixa-app:*; run_cleanup
check "no local tags to compare with: no registry name is deleted" '[ "$(left logixa-app)" = 123456789 ]'

echo; echo "passed $pass, failed $fail"
rm -rf "$T"
[ "$fail" = 0 ]
