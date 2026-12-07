/** One executed query, newest first. */
export type QueryHistoryEntry = {
  readonly sql: string
  readonly at: number
}

/** A named query the user saved for later. */
export type FavoriteQuery = {
  readonly name: string
  readonly sql: string
  readonly at: number
}

export const HISTORY_LIMIT = 40

const HISTORY_KEY = "carcaj.queryHistory"
const FAVORITES_KEY = "carcaj.favoriteQueries"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function readEntries(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter(isRecord) : []
}

function readSql(record: Record<string, unknown>): string | null {
  const sql = record["sql"]

  return typeof sql === "string" && sql.trim() !== "" ? sql.trim() : null
}

function readAt(record: Record<string, unknown>): number {
  const at = record["at"]

  return typeof at === "number" && Number.isFinite(at) ? at : 0
}

/** Validates untrusted stored history, dropping malformed entries. */
export function normalizeHistory(value: unknown): QueryHistoryEntry[] {
  const entries: QueryHistoryEntry[] = []
  const seen = new Set<string>()

  for (const record of readEntries(value)) {
    const sql = readSql(record)
    if (sql === null || seen.has(sql)) continue
    seen.add(sql)
    entries.push({ sql, at: readAt(record) })
  }

  return entries.slice(0, HISTORY_LIMIT)
}

/** Short display name for a query: its SQL compacted to one line. */
export function favoriteName(sql: string): string {
  const compact = sql.replace(/\s+/g, " ").trim()

  return compact.length > 48 ? `${compact.slice(0, 47)}…` : compact
}

/** Validates untrusted stored favorites, dropping malformed entries. */
export function normalizeFavorites(value: unknown): FavoriteQuery[] {
  const entries: FavoriteQuery[] = []
  const seen = new Set<string>()

  for (const record of readEntries(value)) {
    const sql = readSql(record)
    if (sql === null || seen.has(sql)) continue
    seen.add(sql)
    const name = record["name"]

    entries.push({
      name: typeof name === "string" && name.trim() !== "" ? name.trim() : favoriteName(sql),
      sql,
      at: readAt(record),
    })
  }

  return entries
}

/** Prepends a query, deduplicating by SQL and trimming to the limit. */
export function recordHistory(
  entries: readonly QueryHistoryEntry[],
  sql: string,
  at: number,
  limit = HISTORY_LIMIT,
): QueryHistoryEntry[] {
  const trimmed = sql.trim()
  if (trimmed === "" || limit <= 0) return [...entries]

  return [{ sql: trimmed, at }, ...entries.filter((entry) => entry.sql !== trimmed)].slice(0, limit)
}

/** Adds a favorite, or removes it when the same SQL is already saved. */
export function toggleFavorite(
  favorites: readonly FavoriteQuery[],
  sql: string,
  at: number,
): FavoriteQuery[] {
  const trimmed = sql.trim()
  if (trimmed === "") return [...favorites]
  if (favorites.some((favorite) => favorite.sql === trimmed)) {
    return favorites.filter((favorite) => favorite.sql !== trimmed)
  }

  return [{ name: favoriteName(trimmed), sql: trimmed, at }, ...favorites]
}

function readStored<T>(key: string, normalize: (value: unknown) => T[]): T[] {
  if (typeof window === "undefined") return []

  try {
    return normalize(JSON.parse(window.localStorage.getItem(key) ?? "null"))
  } catch {
    return []
  }
}

function writeStored(key: string, value: unknown): void {
  if (typeof window === "undefined") return

  window.localStorage.setItem(key, JSON.stringify(value))
}

export function readHistory(): QueryHistoryEntry[] {
  return readStored(HISTORY_KEY, normalizeHistory)
}

export function writeHistory(entries: readonly QueryHistoryEntry[]): void {
  writeStored(HISTORY_KEY, entries)
}

export function readFavorites(): FavoriteQuery[] {
  return readStored(FAVORITES_KEY, normalizeFavorites)
}

export function writeFavorites(favorites: readonly FavoriteQuery[]): void {
  writeStored(FAVORITES_KEY, favorites)
}
