import { describe, expect, it } from "vitest"

import {
  favoriteName,
  normalizeFavorites,
  normalizeHistory,
  recordHistory,
  toggleFavorite,
} from "./query-history"

describe("normalizeHistory", () => {
  it("returns an empty list for non-arrays", () => {
    expect(normalizeHistory(null)).toEqual([])
    expect(normalizeHistory("nope")).toEqual([])
  })

  it("drops malformed and duplicate entries", () => {
    const history = normalizeHistory([
      { sql: "SELECT 1", at: 10 },
      { sql: "  ", at: 11 },
      { sql: 42, at: 12 },
      { sql: "SELECT 1", at: 13 },
      "nope",
      { sql: "SELECT 2" },
    ])

    expect(history).toEqual([
      { sql: "SELECT 1", at: 10 },
      { sql: "SELECT 2", at: 0 },
    ])
  })
})

describe("recordHistory", () => {
  it("prepends, trims and deduplicates by SQL", () => {
    const first = recordHistory([], "SELECT 1", 10)
    const second = recordHistory(first, "SELECT 2", 20)
    const repeated = recordHistory(second, " SELECT 1 ", 30)

    expect(repeated).toEqual([
      { sql: "SELECT 1", at: 30 },
      { sql: "SELECT 2", at: 20 },
    ])
  })

  it("ignores blank queries and respects the limit", () => {
    expect(recordHistory([], "   ", 1)).toEqual([])
    expect(recordHistory([], "SELECT 1", 1, 0)).toEqual([])
    expect(recordHistory([{ sql: "SELECT 1", at: 1 }], "SELECT 2", 2, 1)).toEqual([
      { sql: "SELECT 2", at: 2 },
    ])
  })
})

describe("favorites", () => {
  it("builds a short display name from the SQL", () => {
    expect(favoriteName("SELECT a,\n  b\nFROM t")).toBe("SELECT a, b FROM t")
    expect(favoriteName(`SELECT ${"x".repeat(80)}`)).toHaveLength(48)
  })

  it("toggles a favorite by SQL", () => {
    const saved = toggleFavorite([], "SELECT 1", 10)
    expect(saved).toEqual([{ name: "SELECT 1", sql: "SELECT 1", at: 10 }])

    const removed = toggleFavorite(saved, " SELECT 1 ", 20)
    expect(removed).toEqual([])
  })

  it("normalizes stored favorites", () => {
    expect(
      normalizeFavorites([
        { name: "ventas", sql: "SELECT * FROM ventas", at: 1 },
        { sql: "SELECT 2" },
        { sql: "SELECT 2" },
        null,
      ]),
    ).toEqual([
      { name: "ventas", sql: "SELECT * FROM ventas", at: 1 },
      { name: "SELECT 2", sql: "SELECT 2", at: 0 },
    ])
  })
})
