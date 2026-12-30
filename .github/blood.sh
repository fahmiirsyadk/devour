#!/bin/sh
# Installs the version of Blood that Devour is built with into $1.
set -eu
version=0.0.28
case "$(uname -s):$(uname -m)" in
    Linux:x86_64) name=blood-$version-linux-x86_64.tar.gz; sum=48d8559540831112ae35d5699db990eec5176566eee8e3ac29505fd34e62c1e6 ;;
    Linux:aarch64) name=blood-$version-linux-arm64.tar.gz; sum=5dfb7513c951b806aa32caf6c2bfedefd07e509571634624f5f27062ad219870 ;;
    Darwin:arm64) name=blood-$version-macos-arm64.tar.gz; sum=d057a989731a975d68da322a5cee546b72dff5a0553ae9a7df0bf3cdbe2bf028 ;;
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
