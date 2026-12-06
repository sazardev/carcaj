import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import { type ExportData, selectionData, serialize } from "./export"

const table: QueryTable = {
  columns: [
    { name: "region", type: "Utf8" },
    { name: "ventas", type: "Int32" },
    { name: "margen", type: "Float64" },
  ],
  rows: [
    ["Norte", "120", "12.5"],
    ['Sur, "x"', "80", "∅"],
    ["Este", "30", "3"],
  ],
  totalRows: 3,
  truncated: false,
}

const data: ExportData = {
  columns: ["region", "ventas", "margen"],
  types: ["Utf8", "Int32", "Float64"],
  rows: table.rows,
}

describe("selectionData", () => {
  it("returns the whole table without a selection", () => {
    expect(selectionData(table, null)).toEqual({
      columns: ["region", "ventas", "margen"],
      types: ["Utf8", "Int32", "Float64"],
      rows: table.rows,
    })
  })

  it("slices the selected rectangle", () => {
    const sliced = selectionData(table, {
      anchor: { row: 0, col: 1 },
      focus: { row: 1, col: 2 },
    })

    expect(sliced.columns).toEqual(["ventas", "margen"])
    expect(sliced.types).toEqual(["Int32", "Float64"])
    expect(sliced.rows).toEqual([
      ["120", "12.5"],
      ["80", "∅"],
    ])
  })
})

describe("serialize", () => {
  it("writes TSV with and without a header", () => {
    expect(serialize(data, "tsv")).toBe(
      'region\tventas\tmargen\nNorte\t120\t12.5\n"Sur, ""x"""\t80\t∅\nEste\t30\t3',
    )
    expect(serialize(data, "tsv", { header: false }).split("\n")).toHaveLength(3)
  })

  it("quotes CSV fields", () => {
    expect(serialize(data, "csv").split("\n")[2]).toBe('"Sur, ""x""",80,∅')
  })

  it("writes typed JSON", () => {
    expect(JSON.parse(serialize(data, "json"))).toEqual([
      { region: "Norte", ventas: 120, margen: 12.5 },
      { region: 'Sur, "x"', ventas: 80, margen: null },
      { region: "Este", ventas: 30, margen: 3 },
    ])
  })

  it("writes one JSON object per line", () => {
    const lines = serialize(data, "jsonl").split("\n")

    expect(lines).toHaveLength(3)
    expect(JSON.parse(lines[0] ?? "")).toEqual({ region: "Norte", ventas: 120, margen: 12.5 })
  })

  it("writes a Markdown table escaping pipes", () => {
    const markdown = serialize({ ...data, rows: [["a|b", "1", "2"]] }, "markdown")

    expect(markdown.split("\n")[0]).toBe("| region | ventas | margen |")
    expect(markdown).toContain("| a\\|b | 1 | 2 |")
  })

  it("writes aligned plain text", () => {
    const text = serialize(data, "txt").split("\n")

    expect(text[0]).toContain("region")
    expect(text[1]).toContain("---")
    expect(text).toHaveLength(5)
  })

  it("writes SQL inserts with typed values", () => {
    const statements = serialize(data, "sql").split("\n")

    expect(statements[0]).toBe(
      'INSERT INTO resultado ("region", "ventas", "margen") VALUES (\'Norte\', 120, 12.5);',
    )
    expect(statements[1]).toContain("NULL")
    expect(statements[1]).toContain("'Sur, \"x\"'")
  })
})
