import { tableFromArrays, tableToIPC } from "apache-arrow"
import { describe, expect, it } from "vitest"

import { decodeQuery, MAX_RENDER_ROWS, mergeQueryTables, type QueryTable } from "./arrow"

describe("decodeQuery", () => {
  it("decodes an Arrow IPC stream into columns and rows", () => {
    const table = tableFromArrays({
      name: ["alpha", "beta"],
      value: Int32Array.from([1, 2]),
    })
    table.schema.metadata.set("carcaj.truncated", "true")

    const decoded = decodeQuery(tableToIPC(table, "stream"))

    expect(decoded.columns.map((column) => column.name)).toEqual(["name", "value"])
    expect(decoded.rows).toEqual([
      ["alpha", "1"],
      ["beta", "2"],
    ])
    expect(decoded.totalRows).toBe(2)
    expect(decoded.truncated).toBe(true)
  })

  it("decodes an empty result but keeps the schema", () => {
    const table = tableFromArrays({ name: [] as string[] })

    const decoded = decodeQuery(tableToIPC(table, "stream"))

    expect(decoded.columns).toHaveLength(1)
    expect(decoded.rows).toHaveLength(0)
    expect(decoded.totalRows).toBe(0)
  })
})

describe("mergeQueryTables", () => {
  const page = (rows: string[][], totalRows: number): QueryTable => ({
    columns: [{ name: "n", type: "Utf8" }],
    rows,
    totalRows,
    truncated: false,
  })

  it("appends pages and keeps the render cap", () => {
    const merged = mergeQueryTables(
      page(
        Array.from({ length: 600 }, () => ["a"]),
        5000,
      ),
      page(
        Array.from({ length: 600 }, () => ["b"]),
        5000,
      ),
    )

    expect(merged.rows).toHaveLength(MAX_RENDER_ROWS)
    expect(merged.rows[0]).toEqual(["a"])
    expect(merged.rows[MAX_RENDER_ROWS - 1]).toEqual(["b"])
    expect(merged.totalRows).toBe(5000)
  })

  it("keeps the schema when the next page has none", () => {
    const merged = mergeQueryTables(page([["a"]], 1), {
      ...page([], 1),
      columns: [],
    })

    expect(merged.columns[0]?.name).toBe("n")
  })
})
