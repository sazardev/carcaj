#!/usr/bin/env bash
# Fails when a file grows into an "all-in-one" file.
#
# Usage:
#   check-file-size.sh          check staged files (pre-commit)
#   check-file-size.sh --all    check every tracked file (CI)
#
# Limits can be overridden with MAX_CODE_LINES, MAX_DOC_LINES and MAX_BYTES.
set -euo pipefail

MAX_CODE_LINES=${MAX_CODE_LINES:-400}
MAX_DOC_LINES=${MAX_DOC_LINES:-600}
MAX_BYTES=${MAX_BYTES:-524288} # 512 KiB

case "${1:-}" in
    "") list_cmd=(git diff --cached --name-only --diff-filter=ACM -z) ;;
    --all) list_cmd=(git ls-files -z) ;;
    *)
        echo "usage: $0 [--all]" >&2
        exit 2
        ;;
esac

status=0
checked=0

while IFS= read -r -d '' file; do
    [ -f "$file" ] || continue

    case "$file" in
        # Generated, vendored or binary files.
        Cargo.lock | *Cargo.lock | pnpm-lock.yaml | *pnpm-lock.yaml | \
            *.png | *.ico | *.icns | *.jpg | *.jpeg | *.gif | *.webp | \
            *.pdf | *.woff | *.woff2 | *.ttf | *.otf)
            continue
            ;;
    esac

    bytes=$(wc -c <"$file" | tr -d '[:space:]')
    if [ "$bytes" -gt "$MAX_BYTES" ]; then
        printf 'error: %s is %s bytes (max %s). Split it or justify it.\n' \
            "$file" "$bytes" "$MAX_BYTES" >&2
        status=1
    fi

    case "$file" in
        *.md) max=$MAX_DOC_LINES ;;
        *.rs | *.ts | *.tsx | *.js | *.jsx | *.css | *.html | *.json | *.toml | *.yml | *.yaml | *.sh)
            max=$MAX_CODE_LINES
            ;;
        *) continue ;;
    esac

    lines=$(awk 'END { print NR }' "$file")
    if [ "$lines" -gt "$max" ]; then
        printf 'error: %s has %s lines (max %s). One file = one responsibility.\n' \
            "$file" "$lines" "$max" >&2
        status=1
    fi
    checked=$((checked + 1))
done < <("${list_cmd[@]}")

printf 'file-size: checked %s files (code <= %s lines, docs <= %s lines, <= %s KiB)\n' \
    "$checked" "$MAX_CODE_LINES" "$MAX_DOC_LINES" "$((MAX_BYTES / 1024))"

exit "$status"
