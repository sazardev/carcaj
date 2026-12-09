import { MAX_TABS, newTab, type QueryTab } from "./tabs"

const STORAGE_KEY = "carcaj.session"
const MAX_SQL_LENGTH = 200_000

/** Persisted shape of a session (results are never stored). */
export type SavedSession = {
  readonly tabs: readonly { readonly sql: string; readonly maxRows: number }[]
  readonly activeIndex: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

/** Validates an untrusted session, dropping malformed tabs. */
export function normalizeSession(value: unknown): SavedSession | null {
  if (!isRecord(value) || !Array.isArray(value["tabs"])) return null
  const tabs = value["tabs"]
    .filter(isRecord)
    .map((tab) => ({
      sql: typeof tab["sql"] === "string" ? tab["sql"].slice(0, MAX_SQL_LENGTH) : "",
      maxRows:
        typeof tab["maxRows"] === "number" && Number.isFinite(tab["maxRows"])
          ? Math.max(1, Math.trunc(tab["maxRows"]))
          : 500,
    }))
    .slice(0, MAX_TABS)
  if (tabs.length === 0) return null
  const rawIndex = value["activeIndex"]
  const activeIndex =
    typeof rawIndex === "number" ? Math.min(Math.max(0, Math.trunc(rawIndex)), tabs.length - 1) : 0

  return { tabs, activeIndex }
}

/** Reads the last session, if any. */
export function loadSession(): { tabs: QueryTab[]; activeId: number } | null {
  if (typeof window === "undefined") return null
  try {
    const saved = normalizeSession(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"))
    if (saved === null) return null
    const tabs = saved.tabs.map((tab, index) => newTab(index + 1, tab.sql, tab.maxRows))

    return { tabs, activeId: tabs[saved.activeIndex]?.id ?? 1 }
  } catch {
    return null
  }
}

/** Stores the open tabs (SQL and limit only). */
export function saveSession(tabs: readonly QueryTab[], activeId: number): void {
  if (typeof window === "undefined") return
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === activeId),
  )
  const session: SavedSession = {
    tabs: tabs.slice(0, MAX_TABS).map((tab) => ({ sql: tab.sql, maxRows: tab.maxRows })),
    activeIndex,
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}
