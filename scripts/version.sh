#!/usr/bin/env bash
# Single-source version management for Carcaj.
#
# Usage:
#   ./scripts/version.sh current
#   ./scripts/version.sh check          # verify every manifest matches VERSION
#   ./scripts/version.sh sync           # write VERSION into every manifest
#   ./scripts/version.sh bump patch     # also: minor, major or X.Y.Z
#   ./scripts/version.sh notes [X.Y.Z]  # changelog section (Unreleased by default)
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION_FILE="VERSION"
CARGO_MANIFEST="Cargo.toml"
DESKTOP_CARGO="apps/desktop/src-tauri/Cargo.toml"
TAURI_CONF="apps/desktop/src-tauri/tauri.conf.json"
PACKAGE_JSON="apps/desktop/package.json"

current() {
    tr -d '[:space:]' <"$VERSION_FILE"
}

manifest_version() { # kind file
    case "$1" in
        cargo) awk -F'"' '/^version = / { print $2; exit }' "$2" ;;
        json) awk -F'"' '/"version":/ { print $4; exit }' "$2" ;;
    esac
}

check() {
    local expected failed=0
    expected=$(current)
    for spec in \
        "cargo:$CARGO_MANIFEST" \
        "cargo:$DESKTOP_CARGO" \
        "json:$TAURI_CONF" \
        "json:$PACKAGE_JSON"; do
        local kind="${spec%%:*}" file="${spec#*:}" found
        found=$(manifest_version "$kind" "$file")
        if [ "$found" != "$expected" ]; then
            printf 'error: %s has version %s, expected %s\n' \
                "$file" "${found:-?}" "$expected" >&2
            failed=1
        fi
    done
    if [ "$failed" -eq 0 ]; then
        printf 'version: %s (sincronizada)\n' "$expected"
    fi
    return "$failed"
}

replace() { # file sed-expression
    local file=$1 expression=$2
    sed -E "$expression" "$file" >"$file.tmp"
    mv "$file.tmp" "$file"
}

sync() {
    local version
    version=$(current)

    replace "$CARGO_MANIFEST" "s/^version = \"[^\"]*\"/version = \"$version\"/"
    replace "$DESKTOP_CARGO" "s/^version = \"[^\"]*\"/version = \"$version\"/"
    replace "$TAURI_CONF" "s/\"version\": \"[^\"]*\"/\"version\": \"$version\"/"
    replace "$PACKAGE_JSON" "s/\"version\": \"[^\"]*\"/\"version\": \"$version\"/"

    printf 'version: %s aplicada a 4 manifiestos\n' "$version"
}

update_changelog() { # version
    local version=$1 date
    date=$(date +%F)

    awk -v version="$version" -v date="$date" '
        /^## \[Unreleased\]$/ {
            print "## [Unreleased]"
            print ""
            print "## [" version "] - " date
            next
        }
        { print }
    ' CHANGELOG.md >CHANGELOG.md.tmp
    mv CHANGELOG.md.tmp CHANGELOG.md
}

bump() {
    local part=${1:-patch} current_version major minor patch next
    current_version=$(current)
    IFS=. read -r major minor patch <<<"$current_version"

    case "$part" in
        major) major=$((major + 1)); minor=0; patch=0 ;;
        minor) minor=$((minor + 1)); patch=0 ;;
        patch) patch=$((patch + 1)) ;;
        [0-9]*.[0-9]*.[0-9]*) IFS=. read -r major minor patch <<<"$part" ;;
        *)
            echo "usage: $0 bump <major|minor|patch|X.Y.Z>" >&2
            exit 2
            ;;
    esac

    next="$major.$minor.$patch"
    printf '%s\n' "$next" >"$VERSION_FILE"
    sync
    update_changelog "$next"
    printf 'version: %s -> %s\n' "$current_version" "$next"
}

notes() {
    local version=${1:-Unreleased}

    awk -v version="$version" '
        $0 ~ "^## \\[" version "\\]" { capture = 1; next }
        capture && /^## \[/ { exit }
        capture { print }
    ' CHANGELOG.md
}

case "${1:-check}" in
    current) current ;;
    check) check ;;
    sync) sync ;;
    bump) bump "${2:-patch}" ;;
    notes) notes "${2:-Unreleased}" ;;
    *)
        echo "usage: $0 [current|check|sync|bump <part>|notes [version]]" >&2
        exit 2
        ;;
esac
