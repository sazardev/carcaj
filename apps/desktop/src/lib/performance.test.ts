import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import { buildThemeRiverData } from "./chart-advanced-data"
import { summarizeColumns } from "./statistics"

const ROWS = 100_000
const regions = ["Norte", "Sur", "Este", "Oeste", "Centro"]
const channels = ["Online", "Tienda", "Partner", "Marketplace"]
const categories = Array.from({ length: 12 }, (_, index) => `Cat-${index}`)

let state = 42
const random = () => {
  state = (state * 1103515245 + 12345) % 2147483648

  return state / 2147483648
}

const rows = Array.from({ length: ROWS }, (_, index) => [
  regions[index % regions.length] ?? "",
  channels[index % channels.length] ?? "",
  categories[index % categories.length] ?? "",
  `2026-01-${String(1 + (index % 28)).padStart(2, "0")}`,
  String(Math.floor(random() * 500)),
  (random() * 100).toFixed(2),
  String(1 + Math.floor(random() * 40)),
  index % 7 === 0 ? "∅" : String(index % 31),
])

const table: QueryTable = {
  columns: [
    { name: "region", type: "Utf8" },
    { name: "canal", type: "Utf8" },
    { name: "categoria", type: "Utf8" },
    { name: "fecha", type: "Utf8" },
    { name: "ventas", type: "Int32" },
    { name: "margen", type: "Float64" },
    { name: "unidades", type: "Int32" },
    { name: "descuento", type: "Int32" },
  ],
  rows,
  totalRows: ROWS,
  truncated: false,
}

function elapsed(run: () => void): number {
  const start = performance.now()
  run()

  return performance.now() - start
}

// Generous budgets: they catch accidental quadratic work, not machine noise.
describe("presupuestos con 100k filas", () => {
  it("resume las columnas en menos de 2 s", () => {
    expect(elapsed(() => summarizeColumns(table))).toBeLessThan(2000)
  })

  it("construye el río temático en menos de 1 s", () => {
    expect(elapsed(() => buildThemeRiverData(table, 0))).toBeLessThan(1000)
  })

  it("tolera un millón de valores sin desbordar la pila", () => {
    const big: QueryTable = {
      ...table,
      rows: Array.from({ length: 1_000_000 }, (_, index) => [
        "Norte",
        "Online",
        "Cat-1",
        "2026-01-01",
        String(index),
        String(index),
        "1",
        "∅",
      ]),
      totalRows: 1_000_000,
    }

    const summary = summarizeColumns(big)
    expect(summary[4]?.max).toBe(999_999)
  })
})
