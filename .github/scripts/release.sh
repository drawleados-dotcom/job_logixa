#!/usr/bin/env bash
# Runs `logixa-deploy deploy <commit> <app digest> <tools digest>` on the server over SSH.
#
#   SSH_KEY=… FETCH_TOKEN=… DEPLOY_HOST=… DEPLOY_HOST_KEY=… ATTEMPTS=3 LAST_TRY=false \
#     release.sh <commit> <app digest> <tools digest>
#
# Sometimes the server doesn't answer a GitHub machine at all ("Connection timed out"), for as long as
# that machine keeps trying. So when the connection itself fails, this writes reached=false to
# $GITHUB_OUTPUT and exits 0, and deploy.yml tries again from another machine (with another address).
# With LAST_TRY=true it fails instead. Anything else that goes wrong (a refused key, a wrong host key,
# a release the server rejected or rolled back) fails right away: trying again wouldn't help.
# Repeating a release is safe: the server runs one at a time, and releasing the same commit twice
# ends in the same state.
set -euo pipefail

sha=${1:-} app=${2:-} tools=${3:-}
for d in "$app" "$tools"; do
  [[ $d =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "::error::Not an image digest: '$d'"; exit 1; }
done
if [ -z "${SSH_KEY:-}" ]; then
  echo "::error::The DEPLOY_SSH_KEY repository secret is not set (see deploy/README.md)."
  exit 1
fi
install -m 700 -d ~/.ssh
printf '%s\n' "$SSH_KEY" > ~/.ssh/deploy_key
chmod 600 ~/.ssh/deploy_key
echo "$DEPLOY_HOST $DEPLOY_HOST_KEY" > ~/.ssh/known_hosts

err=$(mktemp)
trap 'rm -f "$err"' EXIT
status=0
# This key can only run /usr/local/sbin/logixa-deploy (deploy/ci-deploy.sh) on the server. The server
# sends its log on standard output, so standard error holds only what ssh itself has to say.
printf '%s\n' "$FETCH_TOKEN" | ssh -i ~/.ssh/deploy_key -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
  -o ConnectTimeout=20 -o "ConnectionAttempts=${ATTEMPTS:-3}" -o ServerAliveInterval=30 \
  "root@$DEPLOY_HOST" deploy "$sha" "$app" "$tools" 2> "$err" || status=$?
cat "$err" >&2

if [ "$status" = 0 ]; then
  echo "reached=true" >> "$GITHUB_OUTPUT"
  exit 0
fi
# 255 is ssh's own failure; the release script on the server never exits with it.
if [ "$status" = 255 ] && grep -qiE 'connect to host|timed out|kex_exchange_identification|connection (closed|reset)|broken pipe|not responding' "$err"; then
  if [ "${LAST_TRY:-false}" != true ]; then
    echo "::warning::The server didn't answer this GitHub machine. Trying again from another one."
    echo "reached=false" >> "$GITHUB_OUTPUT"
    exit 0
  fi
  echo "::error::The server didn't answer on SSH from any of the GitHub machines tried, so this version may not be live. Check that the server is up and that its firewall lets GitHub in, then use Actions → Deploy → Run workflow."
fi
exit "$status"
