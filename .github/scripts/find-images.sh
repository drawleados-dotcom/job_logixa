#!/usr/bin/env bash
# Finds the release images already built for a commit's source, and checks that they really are.
# ("Tested" below means built by the pipeline from that source: Deploy runs no tests.)
#
#   REGISTRY=ghcr.io/<owner> find-images.sh <commit> <tree id>     (after `docker login ghcr.io`)
#
# Deploy tags the images it builds (deploy.yml) twice, as single manifests (so a tag's digest IS the
# image's digest):
#   sha-<commit>  the commit it was built from: says exactly which code an image is
#   <tree id>     the hash of that commit's files: a merge commit, or a commit fast-forwarded onto
#                 main, has the same files and therefore reuses the same tested images
# This looks for sha-<commit> first, then <tree id>. For each image it reads the manifest the tag
# points at, computes its digest from those exact bytes, refuses anything but a single image
# manifest (an index would put another digest in front of the tested one), and checks the label CI
# sets when it builds from that source (com.drawlead.logixa=<tree id>), so a tag that was moved by
# hand onto some other image is refused.
#
# Prints, for $GITHUB_OUTPUT:  app=sha256:…  tools=sha256:…  found=sha|tree  built-from=<commit>
# Exit status: 0 found and verified · 1 no tested images for this source · 2 a tag points at
# something that is not a tested image of this source (never deploy it).
set -euo pipefail

sha=${1:-} tree=${2:-}
: "${REGISTRY:?set REGISTRY, e.g. ghcr.io/drawleados-dotcom}"
if ! [[ $sha =~ ^[0-9a-f]{40}$ && $tree =~ ^[0-9a-f]{40}$ ]]; then
  echo "usage: find-images.sh <40-character commit id> <40-character tree id>" >&2
  exit 2
fi
command -v skopeo > /dev/null || { echo "skopeo is required" >&2; exit 2; }

# skopeo reads the registry login from Docker's config (`docker login ghcr.io`).
export REGISTRY_AUTH_FILE=${REGISTRY_AUTH_FILE:-$HOME/.docker/config.json}
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

skopeo_read() {  # <output file> <skopeo inspect args…> — 1 if the tag doesn't exist; other errors shown
  local out=$1
  shift
  if skopeo inspect "$@" > "$out" 2> "$WORK/err"; then return 0; fi
  # A missing tag is expected (nothing published yet); anything else is shown, not hidden.
  if ! grep -qiE 'manifest unknown|not found|name unknown' "$WORK/err"; then
    echo "::warning::Could not read $* from the registry: $(tr '\n' ' ' < "$WORK/err")" >&2
  fi
  return 1
}

DIGEST="" LABEL="" REVISION=""
resolve() {  # <name> <tag> — sets DIGEST, LABEL, REVISION; 1 if the tag doesn't exist, exits 2 if it isn't a tested image
  local ref="$REGISTRY/$1:$2" manifest="$WORK/manifest" config="$WORK/config" type
  skopeo_read "$manifest" --raw "docker://$ref" || return 1
  # The digest of exactly the bytes the registry serves for this tag.
  DIGEST="sha256:$(sha256sum "$manifest" | cut -d' ' -f1)"
  type=$(jq -r '.mediaType // ""' "$manifest")
  case $type in
    application/vnd.oci.image.manifest.v1+json | application/vnd.docker.distribution.manifest.v2+json) ;;
    *)
      echo "::error::$ref is not a single image manifest (media type '${type:-none}'), so its digest is not the tested image's. Refusing it." >&2
      exit 2
      ;;
  esac
  skopeo_read "$config" --config "docker://$REGISTRY/$1@$DIGEST" || { echo "::error::Could not read the config of $1@$DIGEST" >&2; exit 2; }
  LABEL=$(jq -r '.config.Labels["com.drawlead.logixa"] // ""' "$config")
  REVISION=$(jq -r '.config.Labels["org.opencontainers.image.revision"] // ""' "$config")
}

for kind in sha tree; do
  if [ "$kind" = sha ]; then tag="sha-$sha"; else tag=$tree; fi
  resolve logixa-app "$tag" || continue
  app=$DIGEST app_label=$LABEL built_from=$REVISION
  resolve logixa-tools "$tag" || continue
  tools=$DIGEST tools_label=$LABEL

  for image in app tools; do
    if [ "$image" = app ]; then label=$app_label; else label=$tools_label; fi
    if [ "$label" != "$tree" ]; then
      echo "::error::logixa-$image:$tag was not built from source tree $tree (its label says '${label:-none}'). Refusing it." >&2
      exit 2
    fi
  done

  echo "Found the tested images for tree ${tree:0:12} by :$tag (built by CI from commit ${built_from:0:12})" >&2
  echo "  logixa-app@$app" >&2
  echo "  logixa-tools@$tools" >&2
  printf 'app=%s\ntools=%s\nfound=%s\nbuilt-from=%s\n' "$app" "$tools" "$kind" "$built_from"
  exit 0
done

echo "No tested images for commit ${sha:0:12} (tree ${tree:0:12})" >&2
exit 1
