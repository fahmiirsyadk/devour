#!/bin/sh
# Installs the version of Blood that Devour is built with into $1.
set -eu
version=0.0.25
case "$(uname -s):$(uname -m)" in
    Linux:x86_64) name=blood-$version-linux-x86_64.tar.gz; sum=0c5e90877eda2a174500dbe02f37b35b0c5e771a7e60919b3eb42cb517fd7e84 ;;
    Linux:aarch64) name=blood-$version-linux-arm64.tar.gz; sum=68a0dd09f4386ee8a39c4120857e015fc94afa1830ca98341bb7a0fb294b2249 ;;
    Darwin:arm64) name=blood-$version-macos-arm64.tar.gz; sum=d480f13c805a11a829297fd5dcc9cb0cef71fbcbbacae87725dd3edaabdbe566 ;;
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
