import { describe, expect, it } from "vitest"

import {
  bindingFromEvent,
  formatShortcut,
  isBindableShortcut,
  isModifierOnlyKey,
  isReservedShortcut,
  matchesShortcut,
  normalizeShortcut,
  parseShortcut,
  platformFromUserAgent,
  type ShortcutEvent,
} from "./shortcuts"

function keyEvent(overrides: Partial<ShortcutEvent> = {}): ShortcutEvent {
  return {
    key: "k",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...overrides,
  }
}

describe("normalizeShortcut", () => {
  it("canonicalizes aliases and modifier order", () => {
    expect(normalizeShortcut("Shift+Mod+K")).toBe("mod+shift+k")
    expect(normalizeShortcut("cmd + enter")).toBe("mod+enter")
    expect(normalizeShortcut("control-alt-delete")).toBe("ctrl+alt+delete")
    expect(normalizeShortcut("⌘+⇧+k")).toBe("mod+shift+k")
    expect(normalizeShortcut("mod-enter")).toBe("mod+enter")
    expect(normalizeShortcut("  Ctrl + Space ")).toBe("ctrl+space")
    expect(normalizeShortcut("F5")).toBe("f5")
  })

  it("deduplicates repeated modifiers", () => {
    expect(normalizeShortcut("mod+ctrl+mod+k")).toBe("mod+ctrl+k")
  })

  it("rejects invalid combinations", () => {
    expect(normalizeShortcut("")).toBeNull()
    expect(normalizeShortcut("mod")).toBeNull()
    expect(normalizeShortcut("mod+k+j")).toBeNull()
    expect(normalizeShortcut("hyper+k")).toBeNull()
  })

  it("parses into key and modifiers", () => {
    expect(parseShortcut("mod+shift+k")).toEqual({ key: "k", modifiers: ["mod", "shift"] })
  })
})

describe("formatShortcut", () => {
  it("uses ⌘ on macOS and Ctrl elsewhere", () => {
    expect(formatShortcut("mod+shift+k", "macos")).toBe("⌘ + ⇧ + K")
    expect(formatShortcut("mod+shift+k", "linux")).toBe("Ctrl + Shift + K")
    expect(formatShortcut("mod+enter", "windows")).toBe("Ctrl + Enter")
  })

  it("labels special keys", () => {
    expect(formatShortcut("f5", "linux")).toBe("F5")
    expect(formatShortcut("mod+arrowup", "linux")).toBe("Ctrl + ↑")
    expect(formatShortcut("mod+,", "macos")).toBe("⌘ + ,")
  })

  it("marks empty bindings as unassigned", () => {
    expect(formatShortcut("", "linux")).toBe("Sin asignar")
  })
})

describe("isBindableShortcut", () => {
  it("requires a modifier except for function keys", () => {
    expect(isBindableShortcut("k")).toBe(false)
    expect(isBindableShortcut("escape")).toBe(false)
    expect(isBindableShortcut("mod+k")).toBe(true)
    expect(isBindableShortcut("f5")).toBe(true)
    expect(isBindableShortcut("shift+f5")).toBe(true)
  })
})

describe("isReservedShortcut", () => {
  it("protects copy, paste, select all and undo", () => {
    expect(isReservedShortcut("mod+c")).toBe(true)
    expect(isReservedShortcut("shift+mod+z")).toBe(true)
    expect(isReservedShortcut("ctrl+a")).toBe(true)
    expect(isReservedShortcut("mod+k")).toBe(false)
  })
})

describe("matchesShortcut", () => {
  it("expands mod per platform", () => {
    expect(matchesShortcut("mod+k", keyEvent({ ctrlKey: true }), "linux")).toBe(true)
    expect(matchesShortcut("mod+k", keyEvent({ metaKey: true }), "macos")).toBe(true)
    expect(matchesShortcut("mod+k", keyEvent({ ctrlKey: true }), "macos")).toBe(false)
  })

  it("matches modifiers exactly and ignores key case", () => {
    expect(matchesShortcut("mod+k", keyEvent({ key: "K", ctrlKey: true }), "linux")).toBe(true)
    expect(matchesShortcut("mod+k", keyEvent({ ctrlKey: true, shiftKey: true }), "linux")).toBe(
      false,
    )
    expect(matchesShortcut("mod+k", keyEvent(), "linux")).toBe(false)
  })
})

describe("bindingFromEvent", () => {
  it("captures the platform primary modifier as mod", () => {
    expect(bindingFromEvent(keyEvent({ key: "K", ctrlKey: true, shiftKey: true }), "linux")).toBe(
      "mod+shift+k",
    )
    expect(bindingFromEvent(keyEvent({ key: "K", metaKey: true }), "macos")).toBe("mod+k")
    expect(bindingFromEvent(keyEvent({ key: "K", ctrlKey: true }), "macos")).toBe("ctrl+k")
  })

  it("ignores modifier-only keys and unsupported meta outside macOS", () => {
    expect(bindingFromEvent(keyEvent({ key: "Shift", shiftKey: true }), "linux")).toBeNull()
    expect(bindingFromEvent(keyEvent({ key: "k", metaKey: true }), "linux")).toBeNull()
    expect(isModifierOnlyKey("Control")).toBe(true)
  })
})

describe("platformFromUserAgent", () => {
  it("detects the three desktop platforms", () => {
    expect(platformFromUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)")).toBe("macos")
    expect(platformFromUserAgent("Mozilla/5.0 (X11; Linux x86_64)")).toBe("linux")
    expect(platformFromUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("windows")
  })
})
