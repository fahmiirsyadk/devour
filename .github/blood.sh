#!/bin/sh
# Installs the version of Blood that Devour is built with into $1.
set -eu
version=0.0.23
case "$(uname -m)" in
    x86_64) name=blood-$version-linux-x86_64.tar.gz; sum=22bc7b4896607dfc0d69dab91db54416b94367b81646e77d12054f682866ec9a ;;
    aarch64) name=blood-$version-linux-arm64.tar.gz; sum=d91624e00ac7560d213b17b6e0e44bd147710971a15a4fbd6985bf6efb506d7e ;;
    *) echo "no Blood for $(uname -m)" >&2; exit 1 ;;
esac
mkdir -p "$1"
curl -fsSL --proto '=https' --retry 3 --max-time 600 -o "$1/blood.tar.gz" "https://github.com/anomalyco/blood/releases/download/v$version/$name"
echo "$sum  $1/blood.tar.gz" | sha256sum -c -
tar -xzf "$1/blood.tar.gz" -C "$1"
rm "$1/blood.tar.gz"
"$1/blood" --version
