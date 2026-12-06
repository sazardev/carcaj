const KIND_LABELS: Record<string, string> = {
  local_file: "archivo",
  object_storage: "objeto",
  relational_database: "base de datos",
  lakehouse: "lakehouse",
}

/** Formats a source count for the Spanish UI. */
export function formatSourceCount(count: number): string {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError("count must be a non-negative integer")
  }

  return count === 1 ? "1 fuente" : `${count} fuentes`
}

/** Turns a persisted source-kind label into something readable. */
export function formatKind(kind: string): string {
  return KIND_LABELS[kind] ?? kind
}
