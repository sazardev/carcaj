import { describe, expect, it } from "vitest"

import { formatBytes, formatKind } from "./format"

describe("formatKind", () => {
  it("translates known kinds and preserves unknown ones", () => {
    expect(formatKind("local_file")).toBe("archivo")
    expect(formatKind("relational_database")).toBe("base de datos")
    expect(formatKind("otro")).toBe("otro")
  })
})

describe("formatBytes", () => {
  it("uses binary units", () => {
    expect(formatBytes(0)).toBe("0 B")
    expect(formatBytes(1024)).toBe("1 KB")
    expect(formatBytes(1536)).toBe("1.5 KB")
    expect(formatBytes(10 * 1024 * 1024)).toBe("10 MB")
    expect(formatBytes(1024 ** 5)).toBe("1 PB")
  })

  it("rejects invalid sizes", () => {
    expect(() => formatBytes(-1)).toThrow(RangeError)
    expect(() => formatBytes(Number.NaN)).toThrow(RangeError)
  })
})
