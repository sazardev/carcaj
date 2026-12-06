#!/usr/bin/env bash
# Fitness function for the Clean Architecture dependency rule.
#
# Cargo already prevents importing a crate that is not a dependency. This script
# catches the other mistake: adding the wrong dependency to a manifest, or
# reaching around a layer with a fully qualified path.
set -euo pipefail

status=0

fail() {
    printf 'error: %s\n' "$1" >&2
    status=1
}

check_source() {
    local layer=$1 pattern=$2
    shift 2

    local matches
    if matches=$(grep -RInE --include='*.rs' -- "$pattern" "$@" 2>/dev/null); then
        fail "$layer violates the dependency rule:"
        printf '%s\n' "$matches" >&2
    fi
}

check_manifest() {
    local layer=$1 manifest=$2 pattern=$3

    [ -f "$manifest" ] || return 0

    local matches
    if matches=$(grep -nE -- "$pattern" "$manifest"); then
        fail "$layer has a forbidden dependency in $manifest:"
        printf '%s\n' "$matches" >&2
    fi
}

# ── Source imports ────────────────────────────────────────────────────────────
engines='(duckdb|tantivy|rusqlite|polars|tauri|react|react_dom)::'

check_source 'carcaj-domain' "$engines" crates/carcaj-domain/src
check_source 'carcaj-application' "$engines" crates/carcaj-application/src
check_source 'carcaj-adapters' '(carcaj_core|tauri|react)::' crates/carcaj-adapters/src
check_source 'carcaj-core' '(tauri|react)::' crates/carcaj-core/src
check_source 'carcaj-cli' \
    '(carcaj_adapters|carcaj_application|duckdb|tantivy|rusqlite|polars|tauri)::' \
    apps/carcaj-cli/src
check_source 'desktop shell' \
    '(carcaj_adapters|carcaj_application|duckdb|tantivy|rusqlite|polars)::' \
    apps/desktop/src-tauri/src
check_source 'desktop ui' \
    '(from|import\() *["'"'"'](@carcaj/adapters|duckdb|tantivy|better-sqlite3)' \
    apps/desktop/src

# ── Manifests ────────────────────────────────────────────────────────────────
check_manifest 'carcaj-domain' crates/carcaj-domain/Cargo.toml \
    '^[[:space:]]*(carcaj-(application|adapters|core)|duckdb|polars|tantivy|rusqlite|tauri|react)[[:space:].=]'
check_manifest 'carcaj-application' crates/carcaj-application/Cargo.toml \
    '^[[:space:]]*(carcaj-(adapters|core)|duckdb|polars|tantivy|rusqlite|tauri|react)[[:space:].=]'
check_manifest 'carcaj-adapters' crates/carcaj-adapters/Cargo.toml \
    '^[[:space:]]*(carcaj-core|tauri|react)[[:space:].=]'
check_manifest 'carcaj-core' crates/carcaj-core/Cargo.toml \
    '^[[:space:]]*(tauri|react|react-dom)[[:space:].=]'
check_manifest 'carcaj-cli' apps/carcaj-cli/Cargo.toml \
    '^[[:space:]]*(carcaj-(adapters|application)|duckdb|polars|tantivy|rusqlite|tauri)[[:space:].=]'
check_manifest 'desktop shell' apps/desktop/src-tauri/Cargo.toml \
    '^[[:space:]]*(carcaj-(adapters|application)|duckdb|polars|tantivy|rusqlite)[[:space:].=]'
check_manifest 'desktop ui' apps/desktop/package.json \
    '"(duckdb|@duckdb/[^"]+|tantivy|better-sqlite3|@carcaj/adapters)"[[:space:]]*:'

if [ "$status" -eq 0 ]; then
    printf 'architecture: ok (layers, imports and manifests)\n'
fi

exit "$status"
