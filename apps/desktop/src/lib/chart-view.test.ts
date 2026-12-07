import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import { CHART_TYPES } from "./chart-catalog"
import type { ChartTheme } from "./chart-options"
import { buildChartView } from "./chart-view"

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
  ],
  totalRows: 6,
  truncated: false,
}

const theme: ChartTheme = {
  text: "#e8e6e3",
  muted: "#a3a19c",
  grid: "#2a2a2a",
  surface: "#191919",
  soft: "#202020",
  accent: "#c9a97a",
  palette: ["#c9a97a", "#b3906a"],
}

describe("buildChartView", () => {
  for (const meta of CHART_TYPES) {
    it(`builds a view for ${meta.type}`, () => {
      const xIndex = meta.x === "numeric" ? 2 : 0
      const yIndex = meta.y === "numeric" ? 3 : meta.y === "none" ? 0 : 2
      const view = buildChartView(
        table,
        { type: meta.type, xIndex, yIndex, zIndex: 4, aggregation: "sum" },
        theme,
      )

      expect(["chart", "kpi"]).toContain(view.kind)
    })
  }

  it("reports an empty view when there is nothing to draw", () => {
    const empty: QueryTable = { ...table, rows: [], totalRows: 0 }
    const view = buildChartView(
      empty,
      { type: "bar", xIndex: 0, yIndex: 2, zIndex: 0, aggregation: "sum" },
      theme,
    )

    expect(view.kind).toBe("empty")
  })
})
