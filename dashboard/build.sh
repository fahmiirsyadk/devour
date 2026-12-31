#!/bin/sh
set -eu
cd "$(dirname "$0")"

repo=https://github.com/anomalyco/blood-web.git
rev=d5d25260af615e9b89a0fa253ca4464e964dcb0c

if [ "$(cat .blood-web/.rev 2>/dev/null || true)" != "$rev" ]; then
    rm -rf .blood-web
    git init -q .blood-web
    git -C .blood-web fetch -q --depth 1 "$repo" "$rev"
    git -C .blood-web checkout -q FETCH_HEAD
    rm -rf .blood-web/.git
    echo "$rev" >.blood-web/.rev
fi
mkdir -p target
export BLOOD_WASM_LD="${BLOOD_WASM_LD:-$(command -v wasm-ld || true)}"
[ -n "$BLOOD_WASM_LD" ] || { echo "wasm-ld is needed: install lld, or set BLOOD_WASM_LD" >&2; exit 1; }

draft="${DRAFT:-0}"
if [ "$draft" = 1 ]; then how="--dev"; else how="--opt z --lto full --strip-blame"; fi

blood check --all-errors
blood build entry.bw_call --target wasm32-unknown-unknown --emit cdylib $how -o target/app.wasm &
module=$!
blood build site.main -o target/site &
writer=$!
if [ "$draft" != 1 ]; then
    blood test src tools
    blood build rules.main -o target/rules
    target/rules .
fi
wait "$module"
wait "$writer"

rm -rf target/dist
if [ "$draft" = 1 ]; then target/site . target/app.wasm target/dist --draft; else target/site . target/app.wasm target/dist; fi
chmod -R u=rwX,go=rX target/dist
rm -rf dist
mv target/dist dist
