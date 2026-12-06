import { describe, expect, it } from "vitest"

import {
  seedAddSource,
  seedCoreInfo,
  seedQueryIpc,
  seedQueryTable,
  seedRemoveSource,
  seedSearch,
  seedSources,
} from "./seed"

describe("seed mode", () => {
  it("provides a rich sample result", () => {
    const table = seedQueryTable()

    expect(table.columns.map((column) => column.name)).toContain("ventas")
    expect(table.rows.length).toBeGreaterThan(10)
    expect(table.truncated).toBe(false)
    expect(seedQueryIpc().byteLength).toBeGreaterThan(0)
  })

  it("searches the sample sources", () => {
    expect(seedSearch("ventas", 5).length).toBeGreaterThan(0)
    expect(seedSearch("postgres", 5)[0]?.sourceId).toBe("seed-clientes")
    expect(seedSearch("   ", 5)).toEqual([])
  })

  it("mutates the in-memory catalog", () => {
    const before = seedSources().length
    const created = seedAddSource({
      name: "demo",
      kind: "local_file",
      location: "/tmp/demo.parquet",
    })

    expect(seedSources().length).toBe(before + 1)
    expect(seedCoreInfo().sources).toBe(before + 1)
    expect(seedRemoveSource(created.id)).toBe(true)
    expect(seedRemoveSource(created.id)).toBe(false)
    expect(seedSources().length).toBe(before)
    expect(seedCoreInfo().sources).toBe(before)
  })
})
