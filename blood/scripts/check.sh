#!/usr/bin/env bash
# Every check of Devour. Needs the version of blood that README.md names on PATH,
# openssl, curl and strace. Slow the first time, because of the optimised builds.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

blood check
# It exits with 1 for any advice, so only errors and a lint that cannot run stop this.
status=0; blood lint >"$tmp/lint" 2>&1 || status=$?
if [ "$status" -gt 1 ] || grep -q "error lint\[" "$tmp/lint"; then cat "$tmp/lint"; exit 1; fi
echo "lint: $(grep -c "warning lint\[" "$tmp/lint" || true) warnings"
# `blood test --release` runs all but one test, and refuses that one because it
# needs the VM. So name the packages without it, and run devour in two parts.
blood test --release acore astore aingest awatch checks
blood test --release devour -k "real threads" -k "E3 E4" -k L1 -k "L2 C6" -k "L2 U7" -k S7 \
    -k R5 -k R6 -k R8 -k R9 -k "E4: no new" -k "E3 L5" -k N1 -k N2 -k U5 -k U7 -k U11 -k U14 -k N10 -k M6 -k D7 -k D9 -k D10 -k T1 -k T2 -k T5 -k T11 -k T12 -k T13 -k T14 -k T15 -k T16 -k T27 -k T28 -k T29 -k D13 -k D16 -k T19 -k C19 -k H18 -k H34 -k D26 -k D27 -k D28 -k B10 -k B11 -k S14 -k V1 -k V2 -k W1 -k W2 -k W3 -k W5 -k W6 -k W9 -k W12 -k W13 -k W14 -k K1 -k K3 -k K8 -k K9 -k D2 -k J -k Y
blood test --engine vm devour -k "each order" --seeds 60

# Without the names of functions in crash messages, to stay within P9.
blood build devour.main --release --opt s --strip-blame -o ./devour-bin
size=$(stat -c %s ./devour-bin)
# A note and not a failure while Blood itself is this young (SPEC P9).
if [ "$size" -gt 5000000 ]; then echo "note: devour-bin has $size bytes, more than 5 MB (P9)" >&2; fi
blood build checks.main -o ./checks-bin
blood build atools.store_writer.main --release -o "$tmp/writer"

# Runs parts of the checks at the same time and prints each one whole.
failed=0
together() {
    local pids=() names=() i
    for name in "$@"; do
        program=./devour-bin
        if [ "$name" = power ]; then program=$tmp/writer; fi
        ./checks-bin "$name" "$program" >"$tmp/$name.log" 2>&1 &
        pids+=($!); names+=("$name")
    done
    for i in "${!pids[@]}"; do
        wait "${pids[$i]}" || { failed=1; echo "FAILED: checks ${names[$i]}"; }
        cat "$tmp/${names[$i]}.log"
    done
}
together cli count query ingest errors alerts uptime reach notices
together storage power mcp web update
# These measure times, so they run with little beside them.
together server search
together tui
exit "$failed"
