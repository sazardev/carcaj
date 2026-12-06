import { describe, expect, it } from "vitest"

import { formatKind, formatSourceCount } from "./format"

describe("formatSourceCount", () => {
  it("pluralizes Spanish counts", () => {
    expect(formatSourceCount(0)).toBe("0 fuentes")
    expect(formatSourceCount(1)).toBe("1 fuente")
    expect(formatSourceCount(2)).toBe("2 fuentes")
  })

  it("rejects invalid counts", () => {
    expect(() => formatSourceCount(-1)).toThrow(RangeError)
    expect(() => formatSourceCount(1.5)).toThrow(RangeError)
  })
})

describe("formatKind", () => {
  it("translates known kinds and preserves unknown ones", () => {
    expect(formatKind("local_file")).toBe("archivo")
    expect(formatKind("relational_database")).toBe("base de datos")
    expect(formatKind("otro")).toBe("otro")
  })
})
