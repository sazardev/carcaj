import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import { quantile, summarizeColumns } from "./statistics"

const table: QueryTable = {
  columns: [
    { name: "region", type: "Utf8" },
    { name: "ventas", type: "Int32" },
  ],
  rows: [
    ["Norte", "10"],
    ["Sur", "20"],
    ["Norte", "30"],
    ["Este", "∅"],
  ],
  totalRows: 4,
  truncated: false,
}

describe("quantile", () => {
  it("interpolates between values", () => {
    expect(quantile([], 0.5)).toBeNull()
    expect(quantile([10, 20, 30, 40], 0.5)).toBe(25)
    expect(quantile([10], 0.9)).toBe(10)
  })
})

describe("summarizeColumns", () => {
  it("describes numeric columns", () => {
    const [region, ventas] = summarizeColumns(table)

    expect(region?.kind).toBe("categorical")
    expect(region?.distinct).toBe(3)
    expect(ventas?.count).toBe(3)
    expect(ventas?.nulls).toBe(1)
    expect(ventas?.median).toBe(20)
    expect(ventas?.mean).toBe(20)
    expect(ventas?.stdDev).toBeCloseTo(10)
  })
})
