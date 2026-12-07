import { describe, expect, it } from "vitest"

import { normalizeKeybindings } from "./keybindings"
import { detectConflicts, findConflict } from "./shortcut-conflicts"
import { DEFAULT_KEYBINDINGS } from "./shortcuts"

describe("normalizeKeybindings", () => {
  it("returns defaults for invalid data", () => {
    expect(normalizeKeybindings(null)).toEqual(DEFAULT_KEYBINDINGS)
    expect(normalizeKeybindings("nope")).toEqual(DEFAULT_KEYBINDINGS)
  })

  it("migrates the legacy run shortcut", () => {
    expect(normalizeKeybindings(undefined, "mod-shift-enter").runQuery).toBe("mod+shift+enter")
    expect(normalizeKeybindings(undefined, "f5").runQuery).toBe("f5")
    expect(normalizeKeybindings(undefined, "nope").runQuery).toBe("mod+enter")
  })

  it("prefers stored keybindings over the legacy value", () => {
    expect(normalizeKeybindings({ runQuery: "mod+k" }, "f5").runQuery).toBe("mod+k")
  })

  it("fills missing ids with defaults", () => {
    const bindings = normalizeKeybindings({ runQuery: "mod+shift+k" })

    expect(bindings.runQuery).toBe("mod+shift+k")
    expect(bindings.openPalette).toBe("mod+k")
  })

  it("drops unbindable and reserved values", () => {
    const bindings = normalizeKeybindings({ runQuery: "c", openPalette: "mod+c" })

    expect(bindings.runQuery).toBe("mod+enter")
    expect(bindings.openPalette).toBe("mod+k")
  })

  it("resolves duplicates deterministically", () => {
    const bindings = normalizeKeybindings({ runQuery: "mod+k", openPalette: "mod+k" })

    expect(bindings.runQuery).toBe("mod+k")
    expect(bindings.openPalette).toBe("")
  })
})

describe("shortcut conflicts", () => {
  it("has no conflicts in the defaults", () => {
    expect(detectConflicts(DEFAULT_KEYBINDINGS, "linux")).toEqual([])
    expect(detectConflicts(DEFAULT_KEYBINDINGS, "macos")).toEqual([])
  })

  it("finds duplicates in the binding map", () => {
    const bindings = { ...DEFAULT_KEYBINDINGS, openPalette: "mod+enter" }

    expect(detectConflicts(bindings, "linux")).toEqual([
      { first: "runQuery", second: "openPalette", binding: "ctrl+enter" },
    ])
    expect(findConflict(bindings, "openPalette", "mod+enter", "linux")).toBe("runQuery")
  })

  it("treats mod and ctrl as the same key outside macOS", () => {
    const bindings = { ...DEFAULT_KEYBINDINGS, focusSearch: "ctrl+k" }

    expect(findConflict(bindings, "focusSearch", "ctrl+k", "linux")).toBe("openPalette")
    expect(findConflict(bindings, "focusSearch", "ctrl+k", "macos")).toBeNull()
  })
})
