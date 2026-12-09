#!/usr/bin/env bash
# Tests find-images.sh against a fake registry (a stub `skopeo`): tags that point at the tested
# single-image manifests are found with the digest of their exact bytes; an image index, a wrong
# label or a missing image is refused or not found.
# Run by CI (job `checks`):  bash .github/scripts/find-images.test.sh
set -uo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/reg"
SHA=1111111111111111111111111111111111111111
TREE=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
export REGISTRY=ghcr.io/x FAKE_REG=$T/reg REGISTRY_AUTH_FILE=/dev/null

# Fake skopeo: `inspect --raw docker://ghcr.io/x/<name>:<tag>` serves reg/<name>:<tag>.manifest;
# `inspect --config docker://ghcr.io/x/<name>@<digest>` serves reg/<name>@<digest>.config.
cat > "$T/bin/skopeo" <<'EOF'
#!/usr/bin/env bash
[ "$1" = inspect ] || exit 9
mode=$2 ref=${3#docker://ghcr.io/x/}
case $mode in
  --raw) f="$FAKE_REG/$ref.manifest" ;;
  --config) f="$FAKE_REG/$ref.config" ;;
  *) exit 9 ;;
esac
[ -f "$f" ] || { echo "manifest unknown" >&2; exit 1; }
cat "$f"
EOF
chmod +x "$T/bin/skopeo"
export PATH="$T/bin:$PATH"

publish() {  # <name> <tag> <label> [media type] — a manifest whose config carries that label
  local type=${4:-application/vnd.oci.image.manifest.v1+json} digest
  printf '{"schemaVersion":2,"mediaType":"%s","config":{"digest":"sha256:c-%s-%s"}}' "$type" "$1" "$3" > "$FAKE_REG/$1:$2.manifest"
  digest="sha256:$(sha256sum "$FAKE_REG/$1:$2.manifest" | cut -d' ' -f1)"
  printf '{"config":{"Labels":{"com.drawlead.logixa":"%s","org.opencontainers.image.revision":"%s"}}}' "$3" "$SHA" > "$FAKE_REG/$1@$digest.config"
  echo "$digest"
}
run() { out=$(bash "$HERE/find-images.sh" "$SHA" "$TREE" 2> "$T/err"); rc=$?; [ -z "${DEBUG:-}" ] || cat "$T/err" >&2; }
pass=0 fail=0
check() { if eval "$2"; then echo "  ok   $1"; pass=$((pass + 1)); else echo "  FAIL $1"; fail=$((fail + 1)); fi; }
reset() { rm -f "$FAKE_REG"/*; }

echo "1. tagged sha-<commit>: found, digests of the exact manifests"
reset; app=$(publish logixa-app "sha-$SHA" "$TREE"); tools=$(publish logixa-tools "sha-$SHA" "$TREE"); run
check "exit 0" '[ $rc = 0 ]'
check "found by sha" 'grep -qx found=sha <<< "$out"'
check "app digest" 'grep -qx "app=$app" <<< "$out"'
check "tools digest" 'grep -qx "tools=$tools" <<< "$out"'
check "built-from" 'grep -qx "built-from=$SHA" <<< "$out"'

echo "2. only the tree tag (merge commit): found by tree"
reset; publish logixa-app "$TREE" "$TREE" > /dev/null; publish logixa-tools "$TREE" "$TREE" > /dev/null; run
check "exit 0, found=tree" '[ $rc = 0 ] && grep -qx found=tree <<< "$out"'

echo "3. nothing published: not found"
reset; run
check "exit 1" '[ $rc = 1 ]'

echo "4. only the app is tagged (tools missing): not found"
reset; publish logixa-app "sha-$SHA" "$TREE" > /dev/null; run
check "exit 1" '[ $rc = 1 ]'

echo "5. the tag points at an image index: refused"
reset; publish logixa-app "sha-$SHA" "$TREE" application/vnd.oci.image.index.v1+json > /dev/null; publish logixa-tools "sha-$SHA" "$TREE" > /dev/null; run
check "exit 2" '[ $rc = 2 ]'
check "explains" 'grep -q "not a single image manifest" "$T/err"'

echo "6. an image built from other source: refused"
reset; publish logixa-app "sha-$SHA" "$TREE" > /dev/null; publish logixa-tools "sha-$SHA" bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb > /dev/null; run
check "exit 2" '[ $rc = 2 ]'
check "explains" 'grep -q "was not built from source tree" "$T/err"'

echo "7. bad arguments: refused"
out=$(bash "$HERE/find-images.sh" nope "$TREE" 2> /dev/null); rc=$?
check "exit 2" '[ $rc = 2 ]'

echo
echo "passed $pass, failed $fail"
[ "$fail" = 0 ]
