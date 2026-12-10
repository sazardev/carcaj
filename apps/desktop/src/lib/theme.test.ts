import { describe, expect, it } from "vitest"

import { resolveTheme, THEME_CHOICES } from "./theme"

describe("resolveTheme", () => {
  it("follows the system preference", () => {
    expect(resolveTheme("system", false)).toBe("paper")
    expect(resolveTheme("system", true)).toBe("ink")
  })

  it("keeps an explicit choice", () => {
    expect(resolveTheme("slate", true)).toBe("slate")
    expect(resolveTheme("graphite", false)).toBe("graphite")
  })

  it("keeps every listed theme as-is", () => {
    for (const option of THEME_CHOICES) {
      if (option.id === "system") continue
      expect(resolveTheme(option.id, false)).toBe(option.id)
      expect(resolveTheme(option.id, true)).toBe(option.id)
    }
  })
})
