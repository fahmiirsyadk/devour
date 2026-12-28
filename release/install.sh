#!/bin/sh
# Installs Devour, or brings it up to date: one program, in one folder.
#
#   curl -fsSL <release address>/latest/download/install.sh | sh
#
# DEVOUR_DIR      where to put it; default ~/.local/bin, or /usr/local/bin for root
# DEVOUR_VERSION  such as 0.1.0; default the newest
# DEVOUR_FROM     another place for releases
set -eu

# Everything is in a function, so that a download that breaks off runs nothing.
main() {
    from=${DEVOUR_FROM:-@RELEASES@}
    case "$from" in
        https://*) proto='=https' ;;
        http://127.0.0.1:*) proto='=http' ;;
        *) stop "this script does not know where releases are; set DEVOUR_FROM" ;;
    esac
    case "$(uname -s):$(uname -m)" in
        Linux:x86_64 | Linux:amd64) name=devour-linux-x86_64 ;;
        Linux:aarch64 | Linux:arm64) name=devour-linux-arm64 ;;
        Darwin:arm64) name=devour-macos-arm64 ;;
        *) stop "there is no program for $(uname -s) $(uname -m)" ;;
    esac
    for tool in curl awk mktemp; do command -v "$tool" >/dev/null || stop "$tool is needed"; done
    if command -v sha256sum >/dev/null; then hasher="sha256sum"
    elif command -v shasum >/dev/null; then hasher="shasum -a 256"
    else stop "sha256sum or shasum is needed"; fi

    if [ -n "${DEVOUR_DIR:-}" ]; then dir=$DEVOUR_DIR
    elif [ "$(id -u)" = 0 ]; then dir=/usr/local/bin
    else dir=${HOME:?}/.local/bin; fi
    mkdir -p "$dir"
    tmp=$(mktemp -d "$dir/.devour.XXXXXX") || stop "cannot write to $dir"
    trap 'rm -rf "$tmp"' EXIT
    trap 'exit 130' INT TERM

    if [ -n "${DEVOUR_VERSION:-}" ]; then version=$DEVOUR_VERSION; else get "$from/latest/download/VERSION" "$tmp/VERSION"; version=$(cat "$tmp/VERSION"); fi
    case "$version" in '' | *[!0-9.]*) stop "not a version: $version" ;; esac
    base=$from/download/v$version
    echo "Downloading Devour $version ($name)"
    get "$base/SHA256SUMS" "$tmp/SHA256SUMS"
    get "$base/$name" "$tmp/devour"

    want=$(awk -v name="$name" '$2 == name || $2 == "*" name { print $1 }' "$tmp/SHA256SUMS")
    have=$($hasher "$tmp/devour" | awk '{ print $1 }')
    [ "${#want}" = 64 ] && [ "$want" = "$have" ] || stop "the checksum is wrong; nothing was installed"
    chmod 755 "$tmp/devour"
    said=$("$tmp/devour" version 2>/dev/null) || stop "the program does not run on this machine; nothing was installed"
    [ "$said" = "devour $version" ] || stop "the program says it is '$said'; nothing was installed"
    mv -f "$tmp/devour" "$dir/devour"

    echo "Installed $dir/devour"
    case ":$PATH:" in *":$dir:"*) ;; *) echo "Add it to your PATH: export PATH=\"$dir:\$PATH\"" ;; esac
    echo "Begin with: devour serve"
    echo "How to set it up, for agents and people: devour guide"
}

stop() { echo "install.sh: $*" >&2; exit 1; }
get() { curl -q -fsSL --proto "$proto" --max-redirs 5 --connect-timeout 20 --max-time 300 --retry 2 -o "$2" -- "$1" || stop "cannot download $1"; }

main "$@"
