import type { QueryTable } from "./arrow"
import { cellNumber } from "./chart-data"
import { quantile } from "./statistics"

/** One box plot group: [min, Q1, median, Q3, max]. */
export type BoxData = {
  readonly kind: "box"
  readonly labels: readonly string[]
  readonly boxes: readonly (readonly number[])[]
}

/** Box plots of a numeric column grouped by another column. */
export function buildBoxData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  maxGroups = 12,
): BoxData | null {
  const groups = new Map<string, number[]>()

  for (const row of table.rows) {
    const label = row[xIndex] ?? "∅"
    const value = cellNumber(row[yIndex] ?? "∅")
    if (value === null) continue
    const bucket = groups.get(label) ?? []
    bucket.push(value)
    groups.set(label, bucket)
  }
  if (groups.size === 0) return null

  const entries = [...groups.entries()]
    .sort((left, right) => right[1].length - left[1].length)
    .slice(0, maxGroups)
  const labels: string[] = []
  const boxes: number[][] = []

  for (const [label, values] of entries) {
    values.sort((left, right) => left - right)
    const min = values[0] ?? 0
    const max = values.at(-1) ?? min
    labels.push(label)
    boxes.push([
      min,
      quantile(values, 0.25) ?? min,
      quantile(values, 0.5) ?? min,
      quantile(values, 0.75) ?? max,
      max,
    ])
  }

  return { kind: "box", labels, boxes }
}

/** Cross-tabulated counts between two columns. */
export type HeatmapData = {
  readonly kind: "heatmap"
  readonly xLabels: readonly string[]
  readonly yLabels: readonly string[]
  readonly values: readonly (readonly [number, number, number])[]
  readonly max: number
}

/** Counts of every x/y pair, bucketing rare categories into "Otros". */
export function buildHeatmapData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  maxCategories = 10,
): HeatmapData | null {
  const pairs = new Map<string, number>()
  const xCounts = new Map<string, number>()
  const yCounts = new Map<string, number>()

  for (const row of table.rows) {
    const x = row[xIndex] ?? "∅"
    const y = row[yIndex] ?? "∅"
    xCounts.set(x, (xCounts.get(x) ?? 0) + 1)
    yCounts.set(y, (yCounts.get(y) ?? 0) + 1)
    const key = `${x}\u0000${y}`
    pairs.set(key, (pairs.get(key) ?? 0) + 1)
  }
  if (pairs.size === 0) return null

  const rank = (counts: Map<string, number>) =>
    [...counts.entries()].sort((left, right) => right[1] - left[1]).map(([label]) => label)
  const xRanked = rank(xCounts)
  const yRanked = rank(yCounts)
  const xKeep = new Set(xRanked.slice(0, maxCategories))
  const yKeep = new Set(yRanked.slice(0, maxCategories))
  const xLabels = [...xKeep, ...(xRanked.length > maxCategories ? ["Otros"] : [])]
  const yLabels = [...yKeep, ...(yRanked.length > maxCategories ? ["Otros"] : [])]
  const xPosition = new Map(xLabels.map((label, index) => [label, index]))
  const yPosition = new Map(yLabels.map((label, index) => [label, index]))
  const cells = new Map<string, number>()

  for (const [key, count] of pairs) {
    const [x = "", y = ""] = key.split("\u0000")
    const xLabel = xKeep.has(x) ? x : "Otros"
    const yLabel = yKeep.has(y) ? y : "Otros"
    const column = xPosition.get(xLabel)
    const row = yPosition.get(yLabel)
    if (column === undefined || row === undefined) continue
    const cell = `${column}\u0000${row}`
    cells.set(cell, (cells.get(cell) ?? 0) + count)
  }

  const values = [...cells.entries()].map(([key, value]) => {
    const [x = 0, y = 0] = key.split("\u0000").map(Number)
    return [x, y, value] as const
  })
  const max = Math.max(1, ...values.map(([, , value]) => value))

  return { kind: "heatmap", xLabels, yLabels, values, max }
}
