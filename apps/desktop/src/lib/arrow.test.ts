import { tableFromArrays, tableToIPC } from "apache-arrow"
import { describe, expect, it } from "vitest"

import { decodeQuery } from "./arrow"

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
