import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import { buildGeoData } from "./chart-geo"

const table: QueryTable = {
  columns: [
    { name: "lon", type: "Float64" },
    { name: "lat", type: "Float64" },
    { name: "ciudad", type: "Utf8" },
  ],
  rows: [
    ["-3.7", "40.4", "Madrid"],
    ["2.35", "48.85", "París"],
    ["300", "0", "Fuera de rango"],
    ["∅", "10", "Sin longitud"],
  ],
  totalRows: 4,
  truncated: false,
}

describe("buildGeoData", () => {
  it("keeps valid longitude/latitude pairs", () => {
    const geo = buildGeoData(table, 0, 1)

    expect(geo?.points).toEqual([
      [-3.7, 40.4],
      [2.35, 48.85],
    ])
  })

  it("returns null without coordinates", () => {
    const empty: QueryTable = { ...table, rows: [], totalRows: 0 }

    expect(buildGeoData(empty, 0, 1)).toBeNull()
  })
})
