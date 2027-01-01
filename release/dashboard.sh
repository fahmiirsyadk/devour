#!/bin/sh
# Builds the browser dashboard and packs dashboard/dist as <out>/devour-dashboard.tar.gz.
set -eu
cd "$(dirname "$0")/.."
out=$1
mkdir -p "$out"
out=$(cd "$out" && pwd)

dashboard/build.sh
[ -f dashboard/dist/index.html ] || { echo "release/dashboard.sh: dashboard/dist/index.html is missing" >&2; exit 1; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R dashboard/dist "$tmp/dashboard"
find "$tmp/dashboard" -name '.*' -exec rm -rf {} +
if find "$tmp/dashboard" -type l | grep -q .; then
    echo "release/dashboard.sh: symlinks are not allowed in dashboard/dist" >&2
    exit 1
fi
tar -czf "$out/devour-dashboard.tar.gz" -C "$tmp" dashboard
ls -lh "$out/devour-dashboard.tar.gz"
