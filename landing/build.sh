#!/bin/sh
set -eu
cd "$(dirname "$0")"

repo=https://github.com/anomalyco/blood-web.git
rev=c5a040364734a80a847bca44cd63f6c66fcfdd15

if [ "$(cat .blood-web/.rev 2>/dev/null || true)" != "$rev" ]; then
    rm -rf .blood-web
    git init -q .blood-web
    git -C .blood-web fetch -q --depth 1 "$repo" "$rev"
    git -C .blood-web checkout -q FETCH_HEAD
    rm -rf .blood-web/.git
    echo "$rev" >.blood-web/.rev
fi
rm -rf .grin
cp -R ../blood/grin .grin
mkdir -p target
export BLOOD_WASM_LD="${BLOOD_WASM_LD:-$(command -v wasm-ld || true)}"
[ -n "$BLOOD_WASM_LD" ] || { echo "wasm-ld is needed: install lld, or set BLOOD_WASM_LD" >&2; exit 1; }

blood check --all-errors
if [ "${SKIP_TESTS:-0}" != 1 ]; then blood test page site; fi
blood build page.root --target wasm32-unknown-unknown --emit cdylib --opt z -o target/page.wasm
blood build site.main -o target/site

rm -rf target/dist
target/site . target/page.wasm target/dist
chmod -R u=rwX,go=rX target/dist
rm -rf dist
mv target/dist dist
