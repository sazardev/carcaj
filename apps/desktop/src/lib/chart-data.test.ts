import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import {
  AGGREGATION_LABELS,
  buildChart,
  cellNumber,
  classifyColumn,
  defaultConfig,
  formatNumber,
} from "./chart-data"
import { profileColumn } from "./chart-profile"

function tableOf(columns: readonly string[], rows: readonly (readonly string[])[]): QueryTable {
  return {
    columns: columns.map((name) => ({ name, type: "Utf8" })),
    rows,
    totalRows: rows.length,
    truncated: false,
  }
}

const sales: QueryTable = tableOf(
  ["region", "ventas", "margen"],
  [
    ["Norte", "120", "12.5"],
    ["Sur", "80", "8"],
    ["Norte", "30", "3"],
    ["Este", "∅", "∅"],
  ],
)

describe("cellNumber", () => {
  it("parses numbers and rejects nulls or text", () => {
    expect(cellNumber("12.5")).toBe(12.5)
    expect(cellNumber("∅")).toBeNull()
    expect(cellNumber("")).toBeNull()
    expect(cellNumber("Norte")).toBeNull()
  })
})

describe("classifyColumn", () => {
  it("separates numeric from categorical columns", () => {
    expect(classifyColumn(sales, 0)).toBe("categorical")
    expect(classifyColumn(sales, 1)).toBe("numeric")
    expect(classifyColumn(sales, 2)).toBe("numeric")
  })

  it("treats an all-null column as categorical", () => {
    expect(classifyColumn(tableOf(["x"], [["∅"], ["∅"]]), 0)).toBe("categorical")
  })
})

describe("profileColumn", () => {
  it("counts missing values, distinct values and top values", () => {
    const profile = profileColumn(sales, 0)

    expect(profile.total).toBe(4)
    expect(profile.present).toBe(4)
    expect(profile.missing).toBe(0)
    expect(profile.distinct).toBe(3)
    expect(profile.top[0]).toEqual({ value: "Norte", count: 2 })
    expect(profile.min).toBeNull()
  })

  it("computes numeric statistics and a histogram", () => {
    const profile = profileColumn(sales, 1)

    expect(profile.present).toBe(3)
    expect(profile.missing).toBe(1)
    expect(profile.min).toBe(30)
    expect(profile.max).toBe(120)
    expect(profile.mean).toBeCloseTo((120 + 80 + 30) / 3)
    expect(profile.histogram).toHaveLength(20)
    expect(profile.histogram.reduce((total, bin) => total + bin.count, 0)).toBe(3)
  })
})

describe("defaultConfig", () => {
  it("prefers a categorical x and a numeric y", () => {
    expect(defaultConfig(sales)).toEqual({
      type: "bar",
      xIndex: 0,
      yIndex: 1,
      aggregation: "sum",
    })
  })
})

describe("buildChart", () => {
  it("aggregates a bar chart by category, sorted by value", () => {
    const chart = buildChart(sales, {
      type: "bar",
      xIndex: 0,
      yIndex: 1,
      aggregation: "sum",
    })

    expect(chart).toEqual({
      kind: "category",
      labels: ["Norte", "Sur", "Este"],
      values: [150, 80, 0],
      truncated: false,
    })
  })

  it("counts rows instead of summing", () => {
    const chart = buildChart(sales, {
      type: "bar",
      xIndex: 0,
      yIndex: 1,
      aggregation: "count",
    })

    expect(chart?.kind).toBe("category")
    if (chart?.kind !== "category") return
    expect(chart.values).toEqual([2, 1, 1])
  })

  it("builds scatter points only for complete numeric pairs", () => {
    const chart = buildChart(sales, {
      type: "scatter",
      xIndex: 1,
      yIndex: 2,
      aggregation: "sum",
    })

    expect(chart).toEqual({
      kind: "scatter",
      points: [
        [120, 12.5],
        [80, 8],
        [30, 3],
      ],
    })
  })

  it("builds a histogram over the selected column", () => {
    const chart = buildChart(sales, {
      type: "histogram",
      xIndex: 1,
      yIndex: 1,
      aggregation: "sum",
    })

    expect(chart?.kind).toBe("histogram")
    if (chart?.kind !== "histogram") return
    expect(chart.labels).toHaveLength(20)
    expect(chart.values.reduce((total, value) => total + value, 0)).toBe(3)
  })

  it("rolls extra donut slices into Otros", () => {
    const rows = Array.from({ length: 14 }, (_, index) => [`cat-${index}`, String(index + 1)])
    const chart = buildChart(tableOf(["categoria", "valor"], rows), {
      type: "donut",
      xIndex: 0,
      yIndex: 1,
      aggregation: "sum",
    })

    expect(chart?.kind).toBe("category")
    if (chart?.kind !== "category") return
    expect(chart.labels).toHaveLength(13)
    expect(chart.labels.at(-1)).toBe("Otros")
    expect(chart.truncated).toBe(true)
  })

  it("builds a KPI with the aggregation label", () => {
    const chart = buildChart(sales, {
      type: "kpi",
      xIndex: 0,
      yIndex: 1,
      aggregation: "sum",
    })

    expect(chart).toEqual({
      kind: "kpi",
      label: `${AGGREGATION_LABELS.sum} · ventas`,
      value: "230",
    })
  })
})

describe("formatNumber", () => {
  it("uses Spanish decimal separators", () => {
    expect(formatNumber(12.5)).toBe("12,5")
  })
})
