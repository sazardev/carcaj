import { describe, expect, it } from "vitest"

import { DEFAULT_PREFERENCES, normalizeFontName, normalizePreferences } from "./preferences"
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
      customFont: "Fira Code",
      codeFont: "system",
      codeSize: "large",
      uiSize: "small",
      lineHeight: "relaxed",
      fontWeight: "semibold",
      density: "compact",
      sidebar: "right",
      sidebarWidth: "wide",
      layout: "split",
      split: "results",
      historyPanel: false,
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
      customFont: "Fira Code",
      codeFont: "system",
      codeSize: "large",
      uiSize: "small",
      lineHeight: "relaxed",
      fontWeight: "semibold",
      density: "compact",
      sidebar: "right",
      sidebarWidth: "wide",
      layout: "split",
      split: "results",
      historyPanel: false,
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
      customFont: 42,
      codeFont: "wingdings",
      uiSize: "gigantic",
      lineHeight: "airy",
      fontWeight: "black",
      density: 42,
      layout: "diagonal",
      split: "huge",
      historyPanel: "yes",
      contrast: "neon",
      radius: 3,
      tableStripes: "yes",
      editorWrap: "yes",
      keybindings: { runQuery: 42, openPalette: "nope" },
    })

    expect(normalized.theme).toBe("system")
    expect(normalized.language).toBe("system")
    expect(normalized.uiFont).toBe("sans")
    expect(normalized.customFont).toBe("")
    expect(normalized.codeFont).toBe("geist")
    expect(normalized.uiSize).toBe("normal")
    expect(normalized.lineHeight).toBe("normal")
    expect(normalized.fontWeight).toBe("normal")
    expect(normalized.density).toBe("normal")
    expect(normalized.layout).toBe("stacked")
    expect(normalized.split).toBe("even")
    expect(normalized.historyPanel).toBe(true)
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

describe("normalizeFontName", () => {
  it("keeps installed font family names", () => {
    expect(normalizeFontName("JetBrains Mono")).toBe("JetBrains Mono")
    expect(normalizeFontName("  Fira Code, Inter  ")).toBe("Fira Code, Inter")
  })

  it("strips characters that could break the CSS value", () => {
    expect(normalizeFontName('Inter"; color: red')).toBe("Inter color red")
    expect(normalizeFontName("Mi fuente <script>")).toBe("Mi fuente script")
  })

  it("rejects non-strings and caps the length", () => {
    expect(normalizeFontName(42)).toBe("")
    expect(normalizeFontName("a".repeat(200))).toHaveLength(80)
  })
})
