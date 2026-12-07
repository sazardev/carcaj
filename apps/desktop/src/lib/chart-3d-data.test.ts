import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import { buildBar3DData, buildScatter3DData, buildSurfaceData } from "./chart-3d-data"

const table: QueryTable = {
  columns: [
    { name: "region", type: "Utf8" },
    { name: "canal", type: "Utf8" },
    { name: "ventas", type: "Int32" },
    { name: "margen", type: "Float64" },
    { name: "unidades", type: "Int32" },
  ],
  rows: [
    ["Norte", "Online", "120", "2.5", "4"],
    ["Sur", "Tienda", "80", "1.5", "2"],
    ["Norte", "Tienda", "150", "3.5", "6"],
    ["Este", "Online", "90", "2.0", "3"],
    ["Sur", "Online", "60", "1.0", "1"],
    ["Este", "Tienda", "110", "2.8", "5"],
    ["Norte", "Online", "120", "2.5", "4"],
  ],
  totalRows: 7,
  truncated: false,
}

describe("buildScatter3DData", () => {
  it("keeps rows with three numeric values", () => {
    const data = buildScatter3DData(table, 2, 3, 4)

    expect(data?.points).toHaveLength(7)
    expect(data?.points[0]).toEqual([120, 2.5, 4])
  })

  it("returns null without numeric triples", () => {
    expect(buildScatter3DData(table, 0, 1, 2)).toBeNull()
  })
})

describe("buildBar3DData", () => {
  it("aggregates heights over the x/y grid", () => {
    const data = buildBar3DData(table, 0, 1, 2, "sum")
    const x = data?.xLabels.indexOf("Norte") ?? -1
    const y = data?.yLabels.indexOf("Online") ?? -1
    const cell = data?.values.find(([xIndex, yIndex]) => xIndex === x && yIndex === y)

    expect(data?.values.length).toBe(6)
    expect(cell?.[2]).toBe(240)
  })

  it("counts rows when the aggregation is count", () => {
    const data = buildBar3DData(table, 0, 1, 2, "count")
    const total = data?.values.reduce((sum, [, , value]) => sum + value, 0)

    expect(total).toBe(7)
  })
})

describe("buildSurfaceData", () => {
  it("bins the numeric plane and averages z", () => {
    const data = buildSurfaceData(table, 2, 4, 3, 4)

    expect(data?.points.length).toBeGreaterThan(0)
    expect(data?.points.every((point) => point.length === 3)).toBe(true)
  })

  it("returns null without numeric triples", () => {
    expect(buildSurfaceData(table, 0, 1, 2)).toBeNull()
  })
})
