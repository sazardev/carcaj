import { describe, expect, it } from "vitest"

import { CATALOGUES, LANGUAGE_VALUES, resolveLanguage, translate } from "./i18n"

describe("resolveLanguage", () => {
  it("keeps explicit choices", () => {
    expect(resolveLanguage("en", "es-ES")).toBe("en")
    expect(resolveLanguage("es", "en-US")).toBe("es")
  })

  it("follows the system preference and falls back to Spanish", () => {
    expect(resolveLanguage("system", "en-GB")).toBe("en")
    expect(resolveLanguage("system", "es-MX")).toBe("es")
    expect(resolveLanguage("system", "fr-FR")).toBe("es")
  })

  it("offers the three choices", () => {
    expect(LANGUAGE_VALUES).toEqual(["system", "es", "en"])
  })
})

describe("translate", () => {
  it("translates known keys in both languages", () => {
    expect(translate("es", "settings.title")).toBe("Ajustes")
    expect(translate("en", "settings.title")).toBe("Settings")
  })

  it("ignores params when the message has no placeholders", () => {
    expect(translate("en", "language.label", { name: "x" })).toBe("Language")
  })

  it("has every message in every language, non-empty", () => {
    const keys = Object.keys(CATALOGUES.es).sort()
    for (const catalogue of Object.values(CATALOGUES)) {
      expect(Object.keys(catalogue).sort()).toEqual(keys)
      for (const value of Object.values(catalogue)) {
        expect(value.trim()).not.toBe("")
      }
    }
  })
})
