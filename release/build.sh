#!/bin/sh
# Makes the files of a release for this kind of processor: release/build.sh <new folder> [address of releases]
# Needs blood on PATH, clang and musl-dev. The program is static, so it runs on every Linux.
set -eu
cd "$(dirname "$0")/.."
out=$1
releases=${2:-}
case "$(uname -m)" in
    x86_64) target=x86_64-unknown-linux-musl; name=devour-linux-x86_64 ;;
    aarch64) target=aarch64-unknown-linux-musl; name=devour-linux-arm64 ;;
    *) echo "no release for $(uname -m)" >&2; exit 1 ;;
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
    sed -i "s|\"@RELEASES@\"|\"$releases\"|" "$tmp/blood/devour/update.blood"
    sed "s|:-@RELEASES@}|:-$releases}|" release/install.sh >"$out/install.sh"
fi
# For every processor of its kind, not only for new ones.
(cd "$tmp/blood" && blood pkg fetch)
(cd "$tmp/blood" && BLOOD_CPU=generic blood build devour.main --release --opt s --strip-blame --target "$target" -o "$out/$name")
[ "$("$out/$name" version)" = "devour $version" ]
if ldd "$out/$name" 2>/dev/null | grep -q '=>'; then echo "$name is not static" >&2; exit 1; fi
echo "$version" >"$out/VERSION"

# The program contains parts of Blood, SQLite and musl.
from=$(dirname "$(command -v blood)")
{
    cat LICENSE
    for file in LICENSE THIRD-PARTY-NOTICES.md UNICODE-LICENSE.txt; do printf '\n\n======== Blood: %s\n\n' "$file"; cat "$from/$file"; done
} >"$out/LICENSES.txt"
ls -l "$out"
