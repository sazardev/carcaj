import { describe, expect, it } from "vitest"

import type { QueryTable } from "./arrow"
import type { Source, Volume } from "./core"
import { buildOptions, detectStringPrefix, pathOptions, snippetText } from "./sql-completion"

const table: QueryTable = {
  columns: [
    { name: "region", type: "Utf8" },
    { name: "ventas", type: "Int32" },
  ],
  rows: [["Norte", "120"]],
  totalRows: 1,
  truncated: false,
}

const sources: Source[] = [
  { id: "s1", name: "ventas", kind: "local_file", location: "/data/ventas.parquet" },
  {
    id: "s2",
    name: "clientes",
    kind: "relational_database",
    location: "postgres://localhost/clientes",
  },
]

const volumes: Volume[] = [
  {
    id: "v1",
    label: "USB",
    mountPoint: "/media/usb",
    kind: "removable",
    readOnly: false,
    totalBytes: 100,
    availableBytes: 50,
    fileSystem: "exfat",
  },
]

describe("detectStringPrefix", () => {
  it("finds the content of the string around the cursor", () => {
    expect(detectStringPrefix("SELECT 'a/b", 11)).toEqual({ from: 8, prefix: "a/b" })
  })

  it("returns null outside strings", () => {
    expect(detectStringPrefix("SELECT 1", 8)).toBeNull()
  })

  it("ignores escaped quotes", () => {
    expect(detectStringPrefix("SELECT 'it\\'s", 13)).toEqual({ from: 8, prefix: "it\\'s" })
  })
})

describe("pathOptions", () => {
  it("suggests mount points, source locations and folders", () => {
    const labels = pathOptions({ sources, volumes, table }).map((option) => option.label)

    expect(labels).toContain("/media/usb/")
    expect(labels).toContain("/data/ventas.parquet")
    expect(labels).toContain("/data/")
    expect(labels).toContain("postgres://localhost/clientes")
    expect(labels).not.toContain("postgres://localhost/")
  })
})

describe("snippetText", () => {
  it("removes the cursor marker and reports its offset", () => {
    expect(snippetText("SELECT $0\nFROM ")).toEqual({ insert: "SELECT \nFROM ", offset: 7 })
  })

  it("places the cursor at the end without a marker", () => {
    expect(snippetText("WHERE x")).toEqual({ insert: "WHERE x", offset: 7 })
  })
})

describe("buildOptions", () => {
  it("includes keywords, functions, sources and result columns", () => {
    const labels = buildOptions({ sources, volumes, table }).map((option) => option.label)

    expect(labels).toContain("SELECT")
    expect(labels).toContain("read_parquet")
    expect(labels).toContain("select_from")
    expect(labels).toContain("cte")
    expect(labels).toContain("ventas")
    expect(labels).toContain("region")
  })

  it("suggests qualified and bare columns from source schemas", () => {
    const labels = buildOptions({
      sources,
      volumes,
      table: null,
      schemas: [
        {
          name: "crm",
          columns: [
            { name: "id", dataType: "BIGINT" },
            { name: "nombre", dataType: "VARCHAR" },
          ],
        },
      ],
    }).map((option) => option.label)

    expect(labels).toContain("crm.id")
    expect(labels).toContain("id")
    expect(labels).toContain("nombre")
  })

  it("does not repeat bare columns already offered by the result", () => {
    const labels = buildOptions({
      sources,
      volumes,
      table,
      schemas: [{ name: "crm", columns: [{ name: "region", dataType: "VARCHAR" }] }],
    }).map((option) => option.label)

    expect(labels.filter((label) => label === "region")).toHaveLength(1)
    expect(labels).toContain("crm.region")
  })
})
