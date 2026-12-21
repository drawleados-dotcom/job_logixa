#!/usr/bin/env bash
# Tests release.sh against a fake ssh (no server needed):  bash .github/scripts/release.test.sh
set -uo pipefail
SCRIPT=$(cd "$(dirname "$0")" && pwd)/release.sh
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/home"
cat > "$T/bin/ssh" <<'SH'
#!/usr/bin/env bash
printf '%s\n' "$*" > "$FAKE/args"; cat > "$FAKE/stdin"
[ -z "$FAKE_OUT" ] || echo "$FAKE_OUT"
[ -z "$FAKE_ERR" ] || echo "$FAKE_ERR" >&2
exit "$FAKE_STATUS"
SH
chmod +x "$T/bin/ssh"
A=sha256:$(printf 'a%.0s' {1..64}); B=sha256:$(printf 'b%.0s' {1..64})
pass=0; fail=0
check() { if eval "$2"; then echo "  ok   $1"; pass=$((pass+1)); else echo "  FAIL $1"; fail=$((fail+1)); fi; }
run() {  # <ssh status> <ssh stdout> <ssh stderr> <last try> [app digest]
  : > "$T/output"
  env PATH="$T/bin:$PATH" HOME="$T/home" FAKE="$T" FAKE_STATUS="$1" FAKE_OUT="$2" FAKE_ERR="$3" LAST_TRY="$4" \
    ATTEMPTS=4 SSH_KEY=key FETCH_TOKEN=tok DEPLOY_HOST=host.test DEPLOY_HOST_KEY="ssh-ed25519 AAAA" \
    GITHUB_OUTPUT="$T/output" bash "$SCRIPT" 1111 "${5-$A}" "$B" > "$T/log" 2>&1
  rc=$?
}
TIMEOUT='ssh: connect to host host.test port 22: Connection timed out'

echo "1. released"
run 0 "Deployed" "" false
check "succeeds, reached=true" '[ $rc = 0 ] && [ "$(cat $T/output)" = reached=true ]'
check "asks for exactly this release" 'grep -q "root@host.test deploy 1111 $A $B$" $T/args'
check "token goes in on standard input only" '[ "$(cat $T/stdin)" = tok ] && ! grep -q tok $T/args'
check "number of attempts passed on" 'grep -q "ConnectionAttempts=4" $T/args'
echo "2. no answer: leaves it to the next machine"
run 255 "" "$TIMEOUT" false
check "succeeds, reached=false" '[ $rc = 0 ] && [ "$(cat $T/output)" = reached=false ]'
echo "3. connection lost during the release: tried again as well"
run 255 "Deploying" "client_loop: send disconnect: Broken pipe" false
check "succeeds, reached=false" '[ $rc = 0 ] && [ "$(cat $T/output)" = reached=false ]'
echo "4. no answer on the last try: fails"
run 255 "" "$TIMEOUT" true
check "fails, with an explanation" '[ $rc = 255 ] && grep -q "::error::The server didn" $T/log'
echo "5. the server rejected the release: fails at once"
run 1 "ERROR: the health check timed out" "" false
check "fails, no other try" '[ $rc = 1 ] && [ ! -s $T/output ]'
echo "6. key or host key refused: fails at once"
run 255 "" "root@host.test: Permission denied (publickey)." false
check "key refused" '[ $rc = 255 ] && [ ! -s $T/output ]'
run 255 "" "Host key verification failed." false
check "host key refused" '[ $rc = 255 ] && [ ! -s $T/output ]'
echo "7. not a digest: never connects"
rm -f "$T/args"; run 0 "" "" false latest
check "fails" '[ $rc = 1 ] && [ ! -f $T/args ]'

echo; echo "passed $pass, failed $fail"
[ "$fail" = 0 ]
