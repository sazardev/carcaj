import { describe, expect, it } from "vitest"

import { DEFAULT_PREFERENCES, normalizePreferences } from "./preferences"
import { DEFAULT_KEYBINDINGS } from "./shortcuts"

describe("normalizePreferences", () => {
  it("returns defaults for non-objects", () => {
    expect(normalizePreferences(null)).toEqual(DEFAULT_PREFERENCES)
    expect(normalizePreferences("nope")).toEqual(DEFAULT_PREFERENCES)
  })

  it("keeps valid values", () => {
    const normalized = normalizePreferences({
      theme: "ink",
      language: "en",
      uiFont: "mono",
      codeSize: "large",
      density: "compact",
      sidebar: "right",
      sidebarWidth: "wide",
      motion: "off",
      contrast: "high",
      radius: "sharp",
      tableStripes: true,
      editorWrap: true,
      keybindings: {
        runQuery: "mod+shift+k",
        openSettings: "mod+,",
        openPalette: "mod+k",
        focusSearch: "f2",
      },
    })

    expect(normalized).toEqual({
      theme: "ink",
      language: "en",
      uiFont: "mono",
      codeSize: "large",
      density: "compact",
      sidebar: "right",
      sidebarWidth: "wide",
      motion: "off",
      contrast: "high",
      radius: "sharp",
      tableStripes: true,
      editorWrap: true,
      keybindings: {
        runQuery: "mod+shift+k",
        openSettings: "mod+,",
        openPalette: "mod+k",
        focusSearch: "f2",
      },
    })
  })

  it("replaces invalid values with defaults", () => {
    const normalized = normalizePreferences({
      theme: "neon",
      language: "klingon",
      uiFont: "comic",
      density: 42,
      contrast: "neon",
      radius: 3,
      tableStripes: "yes",
      editorWrap: "yes",
      keybindings: { runQuery: 42, openPalette: "nope" },
    })

    expect(normalized.theme).toBe("system")
    expect(normalized.language).toBe("system")
    expect(normalized.uiFont).toBe("sans")
    expect(normalized.density).toBe("normal")
    expect(normalized.contrast).toBe("normal")
    expect(normalized.radius).toBe("normal")
    expect(normalized.tableStripes).toBe(false)
    expect(normalized.editorWrap).toBe(false)
    expect(normalized.keybindings).toEqual(DEFAULT_KEYBINDINGS)
  })

  it("migrates the legacy run shortcut into keybindings", () => {
    const normalized = normalizePreferences({ runShortcut: "mod-shift-enter" })

    expect(normalized.keybindings.runQuery).toBe("mod+shift+enter")
    expect(normalized.keybindings.openPalette).toBe(DEFAULT_KEYBINDINGS.openPalette)
  })

  it("prefers stored keybindings over the legacy run shortcut", () => {
    const normalized = normalizePreferences({
      runShortcut: "f5",
      keybindings: { runQuery: "mod+enter" },
    })

    expect(normalized.keybindings.runQuery).toBe("mod+enter")
  })
})
