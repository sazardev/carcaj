import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import {
  buildCandlestickData,
  buildGaugeData,
  buildHierarchyData,
  buildParallelData,
  buildRadarData,
  buildSankeyData,
  buildThemeRiverData,
} from "./chart-advanced-data"

const richTable: QueryTable = {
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

describe("buildRadarData", () => {
  it("uses every numeric column as an indicator", () => {
    const radar = buildRadarData(richTable, 0)

    expect(radar?.indicators.map((indicator) => indicator.name)).toEqual([
      "ventas",
      "margen",
      "unidades",
    ])
    expect(radar?.series).toHaveLength(7)
    expect(radar?.series[0]?.values).toEqual([120, 2.5, 4])
  })

  it("needs at least three numeric columns", () => {
    const narrow: QueryTable = {
      ...richTable,
      columns: richTable.columns.slice(0, 3),
      rows: richTable.rows.map((row) => row.slice(0, 3)),
    }

    expect(buildRadarData(narrow, 0)).toBeNull()
  })
})

describe("buildSankeyData", () => {
  it("aggregates repeated flows and avoids node name clashes", () => {
    const sankey = buildSankeyData(richTable, 0, 1)

    const norteOnline = sankey?.links.find(
      (link) => link.source === "Norte" && link.target === "Online",
    )
    expect(norteOnline?.value).toBe(2)
    expect(sankey?.nodes.map((node) => node.name)).toContain("Norte")
  })
})

describe("buildHierarchyData", () => {
  it("groups the second column under the first", () => {
    const hierarchy = buildHierarchyData(richTable, 0, 1)
    const norte = hierarchy.find((node) => node.name === "Norte")

    expect(norte?.children).toEqual([
      { name: "Online", value: 2 },
      { name: "Tienda", value: 1 },
    ])
  })
})

describe("buildGaugeData", () => {
  it("aggregates the numeric column inside its range", () => {
    const gauge = buildGaugeData(richTable, 2, "sum")

    expect(gauge?.value).toBe(730)
    expect(gauge?.min).toBe(0)
    expect(gauge?.max).toBe(150)
    expect(buildGaugeData(richTable, 2, "count")?.value).toBe(7)
  })
})

describe("buildCandlestickData", () => {
  it("computes OHLC per group sorted by label", () => {
    const candles = buildCandlestickData(richTable, 0, 2)
    const index = candles?.labels.indexOf("Norte") ?? -1

    expect(candles?.labels).toEqual(["Este", "Norte", "Sur"])
    expect(candles?.values[index]).toEqual([120, 120, 120, 150])
  })
})

describe("buildParallelData", () => {
  it("keeps complete numeric rows", () => {
    const parallel = buildParallelData(richTable)

    expect(parallel?.dimensions.map((dimension) => dimension.name)).toEqual([
      "ventas",
      "margen",
      "unidades",
    ])
    expect(parallel?.rows).toHaveLength(7)
    expect(parallel?.dimensions[0]).toEqual({ name: "ventas", min: 60, max: 150 })
  })
})

describe("buildThemeRiverData", () => {
  it("emits [time, value, series] triples sorted by time and aggregated", () => {
    const river = buildThemeRiverData(richTable, 0)

    expect(river?.series).toEqual(["ventas", "margen", "unidades"])
    expect(river?.points).toHaveLength(9)
    expect(river?.points[0]).toEqual(["Este", 200, "ventas"])
  })

  it("needs a numeric column besides the time axis", () => {
    const narrow: QueryTable = {
      ...richTable,
      columns: richTable.columns.slice(0, 1),
      rows: richTable.rows.map((row) => row.slice(0, 1)),
    }

    expect(buildThemeRiverData(narrow, 0)).toBeNull()
  })
})
