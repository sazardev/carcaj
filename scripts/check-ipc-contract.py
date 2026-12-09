#!/usr/bin/env python3
"""Checks that the Tauri IPC DTOs (Rust) and the UI types (TypeScript) agree.

The bridge is not generated yet, so this compares both sides field by field:
Rust structs in apps/desktop/src-tauri/src/lib.rs against the types declared in
apps/desktop/src/lib/core.ts. serde's `rename_all = "camelCase"` is honoured.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RUST = ROOT / "apps/desktop/src-tauri/src/lib.rs"
TS = ROOT / "apps/desktop/src/lib/core.ts"
ARROW_RS = ROOT / "crates/carcaj-application/src/query.rs"
ARROW_TS = ROOT / "apps/desktop/src/lib/arrow.ts"

# Rust struct -> TypeScript type.
PAIRS = {
    "CoreInfo": "CoreInfo",
    "SourceDto": "Source",
    "SearchHitDto": "SearchHit",
    "VolumeDto": "Volume",
    "TableSchemaDto": "TableSchema",
    "ColumnSchemaDto": "ColumnSchema",
}


def camel(name: str) -> str:
    head, *rest = name.split("_")
    return head + "".join(part.capitalize() for part in rest)


def rust_fields(text: str) -> dict[str, list[str]]:
    fields: dict[str, list[str]] = {}
    for match in re.finditer(r"struct (\w+)\s*\{(.*?)\n\}", text, re.S):
        name, body = match.group(1), match.group(2)
        rename = "camelCase" in text[max(0, match.start() - 400):match.start()]
        names = []
        for field in re.finditer(r"^\s+(?:pub )?(\w+):", body, re.M):
            raw = field.group(1)
            names.append(camel(raw) if rename else raw)
        fields[name] = sorted(names)
    return fields


def ts_fields(text: str) -> dict[str, list[str]]:
    fields: dict[str, list[str]] = {}
    for match in re.finditer(r"export type (\w+) = \{(.*?)\n\}", text, re.S):
        name, body = match.group(1), match.group(2)
        names = re.findall(r"readonly (\w+)\??:", body)
        fields[name] = sorted(names)
    return fields


def arrow_metadata() -> tuple[list[str], list[str]]:
    rust = sorted(
        re.findall(
            r'pub const METADATA_\w+: &str = "([^"]+)";',
            ARROW_RS.read_text(),
        )
    )
    text = ARROW_TS.read_text()
    block = text[text.index("export const IPC_METADATA"):]
    block = block[: block.index("} as const")]
    typescript = sorted(re.findall(r': "([^"]+)"', block))

    return rust, typescript


def main() -> int:
    rust = rust_fields(RUST.read_text())
    ts = ts_fields(TS.read_text())
    failed = False

    for rust_name, ts_name in PAIRS.items():
        rust_set = set(rust.get(rust_name, []))
        ts_set = set(ts.get(ts_name, []))
        if not rust_set or not ts_set:
            print(f"error: no se encontró {rust_name} o {ts_name}", file=sys.stderr)
            failed = True
            continue
        if rust_set != ts_set:
            only_rust = sorted(rust_set - ts_set)
            only_ts = sorted(ts_set - rust_set)
            print(
                f"error: {rust_name} ↔ {ts_name} difieren"
                f" (solo Rust: {only_rust}, solo TS: {only_ts})",
                file=sys.stderr,
            )
            failed = True

    rust_meta, ts_meta = arrow_metadata()
    if rust_meta != ts_meta:
        print(
            f"error: metadatos Arrow difieren (Rust: {rust_meta}, TS: {ts_meta})",
            file=sys.stderr,
        )
        failed = True

    if failed:
        return 1
    print(f"ipc-contract: ok ({len(PAIRS)} DTOs y {len(rust_meta)} metadatos coinciden)")

    return 0


if __name__ == "__main__":
    sys.exit(main())
