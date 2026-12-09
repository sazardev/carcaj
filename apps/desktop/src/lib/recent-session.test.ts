import { describe, expect, it } from "vitest"

import { normalizeSession } from "./recent-session"

describe("normalizeSession", () => {
  it("rejects non-objects and empty tab lists", () => {
    expect(normalizeSession(null)).toBeNull()
    expect(normalizeSession("nope")).toBeNull()
    expect(normalizeSession({ tabs: [] })).toBeNull()
  })

  it("keeps valid tabs and clamps the active index", () => {
    const session = normalizeSession({
      tabs: [
        { sql: "SELECT 1", maxRows: 100 },
        { sql: 42, maxRows: "x" },
        { sql: "SELECT 3", maxRows: -5 },
      ],
      activeIndex: 99,
    })

    expect(session?.tabs).toEqual([
      { sql: "SELECT 1", maxRows: 100 },
      { sql: "", maxRows: 500 },
      { sql: "SELECT 3", maxRows: 1 },
    ])
    expect(session?.activeIndex).toBe(2)
  })

  it("defaults the active index and truncates long SQL", () => {
    const session = normalizeSession({ tabs: [{ sql: "x".repeat(300_000), maxRows: 10 }] })

    expect(session?.activeIndex).toBe(0)
    expect(session?.tabs[0]?.sql).toHaveLength(200_000)
  })
})
