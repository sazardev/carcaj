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

/** Formats a byte count with binary units. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    throw new RangeError("bytes must be a non-negative finite number")
  }

  const units = ["B", "KB", "MB", "GB", "TB", "PB"] as const
  let value = bytes
  let unit = 0

  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }

  const digits = unit === 0 || value >= 10 ? 0 : 1
  const rounded = Number(value.toFixed(digits))

  return `${rounded} ${units[unit] ?? "B"}`
}
