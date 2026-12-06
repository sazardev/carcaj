import { describe, expect, it } from "vitest"

import { resolveTheme } from "./theme"

describe("resolveTheme", () => {
  it("follows the system preference", () => {
    expect(resolveTheme("system", false)).toBe("paper")
    expect(resolveTheme("system", true)).toBe("ink")
  })

  it("keeps an explicit choice", () => {
    expect(resolveTheme("slate", true)).toBe("slate")
    expect(resolveTheme("graphite", false)).toBe("graphite")
  })
})
