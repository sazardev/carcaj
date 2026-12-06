/** Formats a source count for the Spanish UI. */
export function formatSourceCount(count: number): string {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError("count must be a non-negative integer")
  }

  return count === 1 ? "1 fuente" : `${count} fuentes`
}
