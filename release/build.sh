#!/bin/sh
# Makes the files of a release for this platform: release/build.sh <new folder> [address of releases]
# On Linux: needs blood on PATH, clang and musl-dev (produces a static binary).
# On macOS arm64: needs blood on PATH and Xcode Command Line Tools.
set -eu
cd "$(dirname "$0")/.."
out=$1
releases=${2:-}
os=$(uname -s)
case "$os:$(uname -m)" in
    Linux:x86_64) target=x86_64-unknown-linux-musl; name=devour-linux-x86_64 ;;
    Linux:aarch64) target=aarch64-unknown-linux-musl; name=devour-linux-arm64 ;;
    Darwin:arm64) target=""; name=devour-macos-arm64 ;;
    *) echo "no release for $os $(uname -m)" >&2; exit 1 ;;
esac
mkdir "$out"
out=$(cd "$out" && pwd)
version=$(sed -n 's/^pub const VERSION: str = "\(.*\)"$/\1/p' blood/devour/main.blood)
[ -n "$version" ]

# A copy, so that the address is never left in the sources.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R blood "$tmp/blood"
if [ -n "$releases" ]; then
    grep -q '"@RELEASES@"' "$tmp/blood/devour/update.blood"
    sed "s|\"@RELEASES@\"|\"$releases\"|" "$tmp/blood/devour/update.blood" >"$tmp/update.blood.new"
    mv "$tmp/update.blood.new" "$tmp/blood/devour/update.blood"
    sed "s|:-@RELEASES@}|:-$releases}|" release/install.sh >"$out/install.sh"
fi
# For every processor of its kind, not only for new ones.
(cd "$tmp/blood" && blood pkg fetch)
if [ -n "$target" ]; then
    (cd "$tmp/blood" && BLOOD_CPU=generic blood build devour.main --release --opt s --strip-blame --target "$target" -o "$out/$name")
    if ldd "$out/$name" 2>/dev/null | grep -q '=>'; then echo "$name is not static" >&2; exit 1; fi
else
    (cd "$tmp/blood" && blood build devour.main --release --opt s --strip-blame -o "$out/$name")
fi
[ "$("$out/$name" version)" = "devour $version" ]
echo "$version" >"$out/VERSION"

# The program contains parts of Blood, SQLite and (on Linux) musl.
from=$(dirname "$(command -v blood)")
{
    cat LICENSE
    for file in LICENSE THIRD-PARTY-NOTICES.md UNICODE-LICENSE.txt; do printf '\n\n======== Blood: %s\n\n' "$file"; cat "$from/$file"; done
} >"$out/LICENSES.txt"
ls -l "$out"
