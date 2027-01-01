#!/bin/sh
# Installs the version of Blood that Devour is built with into $1.
set -eu
version=0.0.30
case "$(uname -s):$(uname -m)" in
    Linux:x86_64) name=blood-$version-linux-x86_64.tar.gz; sum=634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab ;;
    Linux:aarch64) name=blood-$version-linux-arm64.tar.gz; sum=db755c912a1de54152ba1cb7bebcc0cf7266356416df4f29e650df3bae96a387 ;;
    Darwin:arm64) name=blood-$version-macos-arm64.tar.gz; sum=302e8fa1c7cdf15822870f8c4577eb7fd1f4796f06beedba6f545f2ac55007ed ;;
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
