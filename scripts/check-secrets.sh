#!/usr/bin/env bash
# Lightweight secret scan for staged files.
#
# gitleaks remains the authoritative scanner in CI; this catches the obvious
# mistakes before the commit leaves the machine.
set -euo pipefail

pattern='BEGIN (RSA|EC|OPENSSH|PGP) PRIVATE KEY|AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,}|glpat-[A-Za-z0-9_-]{20,}|sk-(live|test)_[A-Za-z0-9]{16,}|sk-[A-Za-z0-9]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}'

status=0
scanned=0

while IFS= read -r -d '' file; do
    [ -f "$file" ] || continue
    case "$file" in
        *.png | *.ico | *.icns | *.jpg | *.jpeg | *.gif | *.webp | \
            *.woff | *.woff2 | *.ttf | *.otf | *.pdf | \
            Cargo.lock | *Cargo.lock | pnpm-lock.yaml)
            continue
            ;;
    esac

    scanned=$((scanned + 1))
    if matches=$(grep -InE -- "$pattern" "$file" 2>/dev/null); then
        printf 'error: possible secret in %s:\n%s\n' "$file" "$matches" >&2
        status=1
    fi
done < <(git diff --cached --name-only --diff-filter=ACM -z)

printf 'secrets: scanned %s staged files\n' "$scanned"

exit "$status"
