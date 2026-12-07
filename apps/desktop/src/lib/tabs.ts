import type { QueryTable } from "./arrow"

/** One query tab: its editor text, limit and last result. */
export type QueryTab = {
  readonly id: number
  readonly title: string
  readonly sql: string
  readonly maxRows: number
  readonly result: QueryTable | null
  readonly error: string | null
}

export const MAX_TABS = 12
export const DEFAULT_SQL = "SELECT 42 AS answer, 'carcaj' AS name"
export const DEFAULT_MAX_ROWS = 500

export type TabSummary = {
  readonly id: number
  readonly title: string
}

/** Short label for a tab, derived from the first line of its SQL. */
export function titleFor(sql: string, index: number): string {
  const firstLine = sql.trim().split("\n")[0] ?? ""
  const compact = firstLine.replace(/\s+/g, " ").trim()
  if (compact === "") return `Consulta ${index + 1}`

  return compact.length > 24 ? `${compact.slice(0, 23)}…` : compact
}

/** Builds a fresh tab. */
export function newTab(id: number, sql = DEFAULT_SQL, maxRows = DEFAULT_MAX_ROWS): QueryTab {
  return { id, title: titleFor(sql, id - 1), sql, maxRows, result: null, error: null }
}

/** Next free tab identifier. */
export function nextTabId(tabs: readonly QueryTab[]): number {
  return tabs.reduce((max, tab) => Math.max(max, tab.id), 0) + 1
}

/** Replaces fields of one tab, leaving the rest untouched. */
export function updateTab(
  tabs: readonly QueryTab[],
  id: number,
  patch: Partial<Omit<QueryTab, "id">>,
): QueryTab[] {
  return tabs.map((tab) => (tab.id === id ? { ...tab, ...patch } : tab))
}

/** Closes a tab and keeps a valid active one (always at least one tab). */
export function closeTab(
  tabs: readonly QueryTab[],
  activeId: number,
  id: number,
): { tabs: QueryTab[]; activeId: number } {
  const index = tabs.findIndex((tab) => tab.id === id)
  const remaining = tabs.filter((tab) => tab.id !== id)

  if (remaining.length === 0) {
    const fresh = newTab(nextTabId(tabs))

    return { tabs: [fresh], activeId: fresh.id }
  }
  if (activeId !== id) return { tabs: remaining, activeId }

  const next = remaining[Math.min(Math.max(index, 0), remaining.length - 1)]
  return { tabs: remaining, activeId: next?.id ?? remaining[0]?.id ?? activeId }
}

/** Lightweight tab list for the tab bar. */
export function summaries(tabs: readonly QueryTab[]): TabSummary[] {
  return tabs.map((tab) => ({ id: tab.id, title: tab.title }))
}
