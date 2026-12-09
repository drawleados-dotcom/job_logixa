#!/usr/bin/env bash
# Finds the release images CI built and tested for a commit, and checks that they really are.
#
#   REGISTRY=ghcr.io/<owner> find-images.sh <commit> <tree id>     (after `docker login ghcr.io`)
#
# CI tags the images it tested (ci.yml, job `publish`) twice:
#   sha-<commit>  the commit CI ran on: says exactly which code an image is
#   <tree id>     the hash of that commit's files: a merge commit, or a commit fast-forwarded onto
#                 main, has the same files and therefore reuses the same tested images
# This looks for sha-<commit> first, then <tree id>, and checks that both images carry the label CI
# sets when it builds them from that source (com.drawlead.logixa=<tree id>), so a tag that was moved
# by hand onto some other image is refused.
#
# Prints, for $GITHUB_OUTPUT:  app=sha256:…  tools=sha256:…  found=sha|tree  built-from=<commit>
# Exit status: 0 found and verified · 1 no tested images for this source · 2 a tag points at an image
# that was not built from this source (never deploy it).
set -euo pipefail

sha=${1:-} tree=${2:-}
: "${REGISTRY:?set REGISTRY, e.g. ghcr.io/drawleados-dotcom}"
if ! [[ $sha =~ ^[0-9a-f]{40}$ && $tree =~ ^[0-9a-f]{40}$ ]]; then
  echo "usage: find-images.sh <40-character commit id> <40-character tree id>" >&2
  exit 2
fi
command -v skopeo > /dev/null || { echo "skopeo is required" >&2; exit 2; }

inspect() {  # <image reference> — manifest digest and labels, read from the registry
  skopeo inspect --no-tags "docker://$1" 2> /dev/null
}

for kind in sha tree; do
  if [ "$kind" = sha ]; then tag="sha-$sha"; else tag=$tree; fi
  app_json=$(inspect "$REGISTRY/logixa-app:$tag") || continue
  tools_json=$(inspect "$REGISTRY/logixa-tools:$tag") || continue

  app=$(jq -r '.Digest' <<< "$app_json")
  tools=$(jq -r '.Digest' <<< "$tools_json")
  for d in "$app" "$tools"; do
    [[ $d =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "::error::Unexpected digest '$d' for :$tag" >&2; exit 2; }
  done
  for image in app tools; do
    if [ "$image" = app ]; then json=$app_json; else json=$tools_json; fi
    label=$(jq -r '.Labels["com.drawlead.logixa"] // ""' <<< "$json")
    if [ "$label" != "$tree" ]; then
      echo "::error::logixa-$image:$tag was not built from source tree $tree (its label says '${label:-none}'). Refusing it." >&2
      exit 2
    fi
  done

  built_from=$(jq -r '.Labels["org.opencontainers.image.revision"] // ""' <<< "$app_json")
  echo "Found the tested images for tree ${tree:0:12} by :$tag (built by CI from commit ${built_from:0:12})" >&2
  echo "  logixa-app@$app" >&2
  echo "  logixa-tools@$tools" >&2
  printf 'app=%s\ntools=%s\nfound=%s\nbuilt-from=%s\n' "$app" "$tools" "$kind" "$built_from"
  exit 0
done

echo "No tested images for commit ${sha:0:12} (tree ${tree:0:12})" >&2
exit 1
