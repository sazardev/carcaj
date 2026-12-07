import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import { parquetType, tableToParquet, toParquetColumns } from "./parquet"

const table: QueryTable = {
  columns: [
    { name: "name", type: "Utf8" },
    { name: "value", type: "Int32" },
    { name: "ratio", type: "Float64" },
  ],
  rows: [
    ["alpha", "1", "1.5"],
    ["beta", "∅", "2.5"],
  ],
  totalRows: 2,
  truncated: false,
}

describe("parquetType", () => {
  it("maps Arrow types to Parquet basic types", () => {
    expect(parquetType("Bool")).toBe("BOOLEAN")
    expect(parquetType("Int8")).toBe("INT32")
    expect(parquetType("Uint32")).toBe("INT32")
    expect(parquetType("Int64")).toBe("INT64")
    expect(parquetType("Float32")).toBe("FLOAT")
    expect(parquetType("Float64")).toBe("DOUBLE")
    expect(parquetType("Decimal128(38, 2)")).toBe("DOUBLE")
    expect(parquetType("Timestamp<MILLISECOND>")).toBe("STRING")
    expect(parquetType("Utf8")).toBe("STRING")
  })
})

describe("toParquetColumns", () => {
  it("keeps names, types and converts cells", () => {
    const columns = toParquetColumns(table)

    expect(columns.map((column) => [column.name, column.type])).toEqual([
      ["name", "STRING"],
      ["value", "INT32"],
      ["ratio", "DOUBLE"],
    ])
    expect(columns[0]?.data).toEqual(["alpha", "beta"])
    expect(columns[1]?.data).toEqual([1, null])
    expect(columns[2]?.data).toEqual([1.5, 2.5])
  })
})

describe("tableToParquet", () => {
  it("writes a valid Parquet file", () => {
    const bytes = tableToParquet(table)
    const decoder = new TextDecoder()

    expect(bytes.byteLength).toBeGreaterThan(8)
    expect(decoder.decode(bytes.slice(0, 4))).toBe("PAR1")
    expect(decoder.decode(bytes.slice(-4))).toBe("PAR1")
  })

  it("writes an empty result with its schema", () => {
    const bytes = tableToParquet({ ...table, rows: [], totalRows: 0 })

    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("PAR1")
  })
})
