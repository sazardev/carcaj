import { describe, expect, it } from "vitest"

import { seriesToTsv } from "./chart-export"

describe("seriesToTsv", () => {
  it("serializes 3D scatter points", () => {
    expect(seriesToTsv({ kind: "scatter3d", points: [[1, 2, 3]] })).toBe("x\ty\tz\n1\t2\t3")
  })

  it("serializes a hierarchy with its depth", () => {
    const text = seriesToTsv([{ name: "A", children: [{ name: "B", value: 2 }] }])

    expect(text).toBe("nivel\tnombre\tvalor\n0\tA\t\n1\tB\t2")
  })

  it("serializes 3D bars with their category labels", () => {
    const text = seriesToTsv({
      kind: "bar3d",
      xLabels: ["Norte"],
      yLabels: ["Online"],
      values: [[0, 0, 4]],
    })

    expect(text).toBe("x\ty\tvalor\nNorte\tOnline\t4")
  })
})
