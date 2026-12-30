#!/bin/sh
# Installs the version of Blood that Devour is built with into $1.
set -eu
version=0.0.28
case "$(uname -s):$(uname -m)" in
    Linux:x86_64) name=blood-$version-linux-x86_64.tar.gz; sum=6722f48ec0407017595c0539682077132385607710f1657e3766884a6483365b ;;
    Linux:aarch64) name=blood-$version-linux-arm64.tar.gz; sum=657610f36a2c0b04148a651f2f1308f58ef304e11f2991a4b7e0ad2207db1bce ;;
    Darwin:arm64) name=blood-$version-macos-arm64.tar.gz; sum=67037f4b13d6e8eacfd9f320dac2a02f9f6fe393263bed06d02ba281db2d9ee1 ;;
    *) echo "no Blood for $(uname -s) $(uname -m)" >&2; exit 1 ;;
esac
mkdir -p "$1"
curl -fsSL --proto '=https' --retry 3 --max-time 600 -o "$1/blood.tar.gz" "https://github.com/anomalyco/blood/releases/download/v$version/$name"
if command -v sha256sum >/dev/null 2>&1; then
    echo "$sum  $1/blood.tar.gz" | sha256sum -c -
else
    echo "$sum  $1/blood.tar.gz" | shasum -a 256 -c -
fi
tar -xzf "$1/blood.tar.gz" -C "$1"
rm "$1/blood.tar.gz"
"$1/blood" --version
