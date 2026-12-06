import { describe, expect, it } from "vitest"

import { DEFAULT_PREFERENCES, normalizePreferences } from "./preferences"

describe("normalizePreferences", () => {
  it("returns defaults for non-objects", () => {
    expect(normalizePreferences(null)).toEqual(DEFAULT_PREFERENCES)
    expect(normalizePreferences("nope")).toEqual(DEFAULT_PREFERENCES)
  })

  it("keeps valid values", () => {
    const normalized = normalizePreferences({
      theme: "ink",
      uiFont: "mono",
      codeSize: "large",
      density: "compact",
      sidebar: "right",
      sidebarWidth: "wide",
      motion: "off",
      tableStripes: true,
      runShortcut: "f5",
    })

    expect(normalized).toEqual({
      theme: "ink",
      uiFont: "mono",
      codeSize: "large",
      density: "compact",
      sidebar: "right",
      sidebarWidth: "wide",
      motion: "off",
      tableStripes: true,
      runShortcut: "f5",
    })
  })

  it("replaces invalid values with defaults", () => {
    const normalized = normalizePreferences({
      theme: "neon",
      uiFont: "comic",
      density: 42,
      tableStripes: "yes",
      runShortcut: null,
    })

    expect(normalized.theme).toBe("system")
    expect(normalized.uiFont).toBe("sans")
    expect(normalized.density).toBe("normal")
    expect(normalized.tableStripes).toBe(false)
    expect(normalized.runShortcut).toBe("mod-enter")
  })
})
