#!/usr/bin/env bash
# setup-cli.sh - verify the JDK and install the latest Morphe CLI JAR.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN_DIR="$ROOT_DIR/bin"
CLI_JAR="$BIN_DIR/morphe-cli.jar"
RELEASES_API="https://api.github.com/repos/MorpheApp/morphe-desktop/releases/latest"

die() {
    printf 'error: %s\n' "$*" >&2
    exit 1
}

need() {
    command -v "$1" >/dev/null 2>&1 || die "missing required command: $1"
}

need java
need curl

java_version="$(java -version 2>&1 | awk -F'"' '/version/ { print $2; exit }')"
java_major="$(printf '%s' "$java_version" | awk -F. '{ if ($1 == "1") print $2; else print $1 }')"

[[ "$java_major" =~ ^[0-9]+$ ]] || die "could not read the Java version (got: ${java_version:-none})"
if (( java_major < 21 )); then
    die "JDK 21 or newer is required (found $java_version)"
fi

printf 'JDK %s detected\n' "$java_version"

release_json="$(curl -fsSL --retry 3 "$RELEASES_API")" \
    || die "could not reach the GitHub releases API"

tag="$(printf '%s' "$release_json" \
    | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' \
    | head -n 1)"
[[ -n "$tag" ]] || die "latest release has no tag"

asset_url="$(printf '%s' "$release_json" \
    | grep -o '"browser_download_url"[[:space:]]*:[[:space:]]*"[^"]*morphe-desktop-[^"]*-all\.jar"' \
    | sed -n 's/.*"\(https[^"]*\)".*/\1/p' \
    | head -n 1)"

if [[ -z "$asset_url" ]]; then
    asset_url="https://github.com/MorpheApp/morphe-desktop/releases/download/${tag}/morphe-desktop-${tag#v}-all.jar"
fi

mkdir -p "$BIN_DIR"
tmp_jar="$(mktemp "$BIN_DIR/morphe-cli.XXXXXX")"
trap 'rm -f "$tmp_jar"' EXIT

printf 'Downloading Morphe CLI %s\n' "$tag"
curl -fL --retry 3 --retry-delay 2 -o "$tmp_jar" "$asset_url" \
    || die "download failed: $asset_url"

[[ -s "$tmp_jar" ]] || die "downloaded JAR is empty"
mv "$tmp_jar" "$CLI_JAR"
trap - EXIT

printf 'Morphe CLI ready: %s\n' "$CLI_JAR"
