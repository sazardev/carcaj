import { describe, expect, it } from "vitest"

import { closeTab, newTab, nextTabId, titleFor, updateTab } from "./tabs"

describe("titleFor", () => {
  it("uses the first SQL line, compacted and shortened", () => {
    expect(titleFor("SELECT 1", 0)).toBe("SELECT 1")
    expect(titleFor("  SELECT   region\nFROM ventas", 0)).toBe("SELECT region")
    expect(titleFor("SELECT a_very_long_column_name_here", 0)).toBe("SELECT a_very_long_colu…")
  })

  it("falls back to the tab number", () => {
    expect(titleFor("   ", 2)).toBe("Consulta 3")
  })
})

describe("newTab", () => {
  it("starts empty of results", () => {
    const tab = newTab(1, "SELECT 1", 100)

    expect(tab).toMatchObject({ id: 1, sql: "SELECT 1", maxRows: 100, result: null, error: null })
    expect(nextTabId([tab])).toBe(2)
  })
})

describe("updateTab", () => {
  it("patches only the target tab", () => {
    const tabs = [newTab(1), newTab(2)]
    const updated = updateTab(tabs, 2, { sql: "SELECT 2", title: "SELECT 2" })

    expect(updated[0]?.sql).not.toBe("SELECT 2")
    expect(updated[1]?.sql).toBe("SELECT 2")
  })
})

describe("closeTab", () => {
  it("activates the neighbour when closing the active tab", () => {
    const tabs = [newTab(1), newTab(2), newTab(3)]
    const closed = closeTab(tabs, 2, 2)

    expect(closed.tabs.map((tab) => tab.id)).toEqual([1, 3])
    expect(closed.activeId).toBe(3)
  })

  it("keeps the active tab when closing another one", () => {
    const tabs = [newTab(1), newTab(2)]
    const closed = closeTab(tabs, 1, 2)

    expect(closed.activeId).toBe(1)
  })

  it("always leaves one fresh tab", () => {
    const closed = closeTab([newTab(7)], 7, 7)

    expect(closed.tabs).toHaveLength(1)
    expect(closed.tabs[0]?.id).toBe(8)
    expect(closed.activeId).toBe(8)
  })
})
