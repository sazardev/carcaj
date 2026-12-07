import { describe, expect, it } from "vitest"

import { createWorkspace, normalizeWorkspace, workspaceFileName } from "./workspace"

const sources = [
  { name: "ventas", kind: "local_file", location: "/data/ventas.csv" },
  { name: "crm", kind: "relational_database", location: "/data/crm.db" },
]

describe("createWorkspace", () => {
  it("keeps the query and deduplicates sources", () => {
    const workspace = createWorkspace({
      sql: "SELECT 1",
      sources: [...sources, { name: "ventas", kind: "local_file", location: "/data/ventas.csv" }],
      savedAt: "2026-01-01T00:00:00.000Z",
    })

    expect(workspace.version).toBe(1)
    expect(workspace.sql).toBe("SELECT 1")
    expect(workspace.sources).toHaveLength(2)
    expect(workspace.savedAt).toBe("2026-01-01T00:00:00.000Z")
  })
})

describe("normalizeWorkspace", () => {
  it("round-trips a created workspace", () => {
    const workspace = createWorkspace({ sql: "SELECT 2", sources })

    expect(normalizeWorkspace(JSON.parse(JSON.stringify(workspace)))).toEqual(workspace)
  })

  it("rejects non-objects and unknown versions", () => {
    expect(normalizeWorkspace(null)).toBeNull()
    expect(normalizeWorkspace("nope")).toBeNull()
    expect(normalizeWorkspace({ version: 99, sql: "", sources: [] })).toBeNull()
  })

  it("drops malformed sources and defaults missing text", () => {
    const workspace = normalizeWorkspace({
      version: 1,
      sources: [
        { name: "ok", kind: "local_file", location: "/a.csv" },
        { name: "", kind: "local_file", location: "/b.csv" },
        { name: "sin location", kind: "local_file" },
        null,
      ],
    })

    expect(workspace?.sql).toBe("")
    expect(workspace?.savedAt).toBe("")
    expect(workspace?.sources).toEqual([{ name: "ok", kind: "local_file", location: "/a.csv" }])
  })
})

describe("workspaceFileName", () => {
  it("stamps the date into a .carcaj name", () => {
    const name = workspaceFileName(new Date("2026-12-07T10:20:30.000Z"))

    expect(name).toBe("carcaj-2026-12-07T10-20-30.carcaj")
  })
})
