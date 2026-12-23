#!/usr/bin/env bash
# remote-decompile.sh - run a headless JADX decompilation on Kaggle.
#
# Usage:
#   ./scripts/remote-decompile.sh <direct-apk-url> [app-name] [--force]
#
# Requires: kaggle CLI, curl, unzip, and a Kaggle API token.
# Reads .env from the repository root when present.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"

if [[ -f "$ENV_FILE" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "$ENV_FILE"
    set +a
fi

die() {
    printf 'error: %s\n' "$*" >&2
    exit 1
}

usage() {
    cat >&2 <<'EOF'
Usage: ./scripts/remote-decompile.sh <direct-apk-url> [app-name] [--force]

  direct-apk-url  Public URL that returns the APK file.
  app-name        Output folder name. Defaults to the APK filename.
  --force         Replace an existing analysis/<app>/decompiled folder.
EOF
    exit 2
}

need() {
    command -v "$1" >/dev/null 2>&1 || die "missing required command: $1"
}

force=0
positional=()
for arg in "$@"; do
    case "$arg" in
        --force) force=1 ;;
        -h|--help) usage ;;
        *) positional+=("$arg") ;;
    esac
done

[[ ${#positional[@]} -ge 1 ]] || usage

APK_URL="${positional[0]}"
APP_NAME="${positional[1]:-}"

[[ "$APK_URL" == http://* || "$APK_URL" == https://* ]] \
    || die "APK URL must start with http:// or https://"

: "${KAGGLE_KERNEL_ID:?set KAGGLE_KERNEL_ID in .env (owner/kernel-slug)}"
: "${KAGGLE_API_TOKEN:?set KAGGLE_API_TOKEN in .env}"

need kaggle
need curl
need unzip

KAGGLE_USERNAME="${KAGGLE_USERNAME:-${KAGGLE_KERNEL_ID%%/*}}"
KAGGLE_KEY="${KAGGLE_KEY:-$KAGGLE_API_TOKEN}"
export KAGGLE_USERNAME KAGGLE_KEY

if [[ -z "$APP_NAME" ]]; then
    url_path="${APK_URL%%\?*}"
    APP_NAME="$(basename "$url_path")"
    APP_NAME="${APP_NAME%.*}"
fi

APP_NAME="$(printf '%s' "$APP_NAME" \
    | tr '[:upper:]' '[:lower:]' \
    | sed 's/[^a-z0-9._-]/-/g; s/--*/-/g; s/^-//; s/-$//')"
[[ -n "$APP_NAME" ]] || die "could not derive an app name; pass one explicitly"

DEST_DIR="$ROOT_DIR/analysis/$APP_NAME/decompiled"
if [[ -e "$DEST_DIR" && "$force" -ne 1 ]]; then
    die "$DEST_DIR already exists; pass --force to replace it"
fi

KERNEL_SLUG="${KAGGLE_KERNEL_ID##*/}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

KERNEL_DIR="$TMP_DIR/kernel"
mkdir -p "$KERNEL_DIR" "$TMP_DIR/output"

cat > "$KERNEL_DIR/kernel-metadata.json" <<EOF
{
  "id": "$KAGGLE_KERNEL_ID",
  "title": "$KERNEL_SLUG",
  "code_file": "decompile.py",
  "language": "python",
  "kernel_type": "script",
  "is_private": true,
  "enable_gpu": false,
  "enable_internet": true,
  "dataset_sources": [],
  "competition_sources": [],
  "kernel_sources": []
}
EOF

APK_URL_B64="$(printf '%s' "$APK_URL" | base64 | tr -d '\n')"

cat > "$KERNEL_DIR/decompile.py" <<PY
import base64
import json
import os
import shutil
import subprocess
import urllib.request
import zipfile

apk_url = base64.b64decode("$APK_URL_B64").decode("utf-8")
work = "/kaggle/working"
apk_path = os.path.join(work, "target.apk")
out_dir = os.path.join(work, "decompiled")
zip_path = os.path.join(work, "decompiled.zip")

print("Downloading APK")
urllib.request.urlretrieve(apk_url, apk_path)
print("APK bytes:", os.path.getsize(apk_path))

print("Resolving JADX release")
api = "https://api.github.com/repos/skylot/jadx/releases/latest"
with urllib.request.urlopen(api) as response:
    release = json.load(response)

assets = {item["name"]: item["browser_download_url"] for item in release["assets"]}
candidates = [
    name for name in assets
    if name.startswith("jadx-")
    and name.endswith(".zip")
    and "gui" not in name
    and "with-jre" not in name
]
if not candidates:
    raise SystemExit("No JADX CLI zip asset found in the latest release")

jadx_zip = os.path.join(work, "jadx.zip")
print("Downloading", candidates[0])
urllib.request.urlretrieve(assets[candidates[0]], jadx_zip)

jadx_dir = os.path.join(work, "jadx")
with zipfile.ZipFile(jadx_zip) as archive:
    archive.extractall(jadx_dir)

jadx_bin = None
for root, _dirs, files in os.walk(jadx_dir):
    if "jadx" in files and os.path.basename(root) == "bin":
        jadx_bin = os.path.join(root, "jadx")
        break
if not jadx_bin:
    raise SystemExit("JADX launcher not found")

os.chmod(jadx_bin, 0o755)
print("Decompiling")
os.makedirs(out_dir, exist_ok=True)
subprocess.run(
    [jadx_bin, "-d", out_dir, "--no-res", "--show-bad-code", apk_path],
    check=True,
)

print("Packing output")
with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as archive:
    for root, _dirs, files in os.walk(out_dir):
        for name in files:
            full = os.path.join(root, name)
            archive.write(full, os.path.relpath(full, out_dir))
print("Wrote", zip_path, os.path.getsize(zip_path), "bytes")
PY

printf 'Pushing Kaggle kernel %s\n' "$KAGGLE_KERNEL_ID"
kaggle kernels push -p "$KERNEL_DIR"

status=""
for ((attempt = 1; attempt <= 180; attempt++)); do
    status="$(kaggle kernels status "$KAGGLE_KERNEL_ID" 2>&1 || true)"
    status_lc="$(printf '%s' "$status" | tr '[:upper:]' '[:lower:]')"
    case "$status_lc" in
        *complete*) break ;;
        *error*|*failed*|*cancel*)
            die "Kaggle kernel failed: $status"
            ;;
    esac
    printf '  [%s/180] %s\n' "$attempt" "$status"
    sleep 30
done

status_lc="$(printf '%s' "$status" | tr '[:upper:]' '[:lower:]')"
case "$status_lc" in
    *complete*) ;;
    *) die "timed out waiting for the Kaggle kernel" ;;
esac

printf 'Downloading kernel output\n'
kaggle kernels output "$KAGGLE_KERNEL_ID" -p "$TMP_DIR/output"

ZIP_FILE="$(find "$TMP_DIR/output" -name decompiled.zip -type f -print -quit)"
[[ -n "$ZIP_FILE" && -f "$ZIP_FILE" ]] \
    || die "kernel finished but decompiled.zip was not produced"

mkdir -p "$ROOT_DIR/analysis/$APP_NAME/notes"
{
    printf 'APK URL: %s\n' "$APK_URL"
    printf 'Kernel: %s\n' "$KAGGLE_KERNEL_ID"
    printf 'Kernel status: %s\n' "$status"
    printf 'Output: %s\n' "$DEST_DIR"
} > "$ROOT_DIR/analysis/$APP_NAME/notes/remote-decompile.log"

if [[ -e "$DEST_DIR" ]]; then
    rm -rf "$DEST_DIR"
fi
mkdir -p "$DEST_DIR"
unzip -q "$ZIP_FILE" -d "$DEST_DIR"

printf 'Decompiled sources: %s\n' "$DEST_DIR"
