import { describe, expect, it } from "vitest"

import { effectiveSql, runsSelection } from "./sql-selection"

describe("effectiveSql", () => {
  it("runs the whole text without a selection", () => {
    expect(effectiveSql("SELECT 1", null)).toBe("SELECT 1")
    expect(effectiveSql("SELECT 1", "   ")).toBe("SELECT 1")
  })

  it("runs only the selected SQL, trimmed", () => {
    const sql = "SELECT 1;\nSELECT 2;\nSELECT 3;"
    const selection = "\nSELECT 2;\n"

    expect(effectiveSql(sql, selection)).toBe("SELECT 2;")
  })
})

describe("runsSelection", () => {
  it("detects a non-blank selection", () => {
    expect(runsSelection("SELECT 1")).toBe(true)
    expect(runsSelection(null)).toBe(false)
    expect(runsSelection("  \n ")).toBe(false)
  })
})
