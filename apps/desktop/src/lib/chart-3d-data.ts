import type { QueryTable } from "./arrow"
import { type Aggregation, cellNumber, extent, NULL_CELL } from "./chart-data"

const MAX_BAR3D_CATEGORIES = 10
const MAX_SURFACE_BINS = 10

export type Scatter3DData = {
  readonly kind: "scatter3d"
  readonly points: readonly (readonly [number, number, number])[]
}

/** Numeric x/y/z triples, one point per row. */
export function buildScatter3DData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  zIndex: number,
): Scatter3DData | null {
  const points: [number, number, number][] = []

  for (const row of table.rows) {
    const x = cellNumber(row[xIndex] ?? NULL_CELL)
    const y = cellNumber(row[yIndex] ?? NULL_CELL)
    const z = cellNumber(row[zIndex] ?? NULL_CELL)
    if (x !== null && y !== null && z !== null) points.push([x, y, z])
  }

  return points.length === 0 ? null : { kind: "scatter3d", points }
}

export type Bar3DData = {
  readonly kind: "bar3d"
  readonly xLabels: readonly string[]
  readonly yLabels: readonly string[]
  /** [x index, y index, height]. */
  readonly values: readonly (readonly [number, number, number])[]
}

type Cell = {
  rows: number
  numbers: number
  sum: number
  min: number
  max: number
}

function cellHeight(cell: Cell, aggregation: Aggregation): number {
  switch (aggregation) {
    case "count":
      return cell.rows
    case "avg":
      return cell.numbers === 0 ? 0 : cell.sum / cell.numbers
    case "min":
      return cell.numbers === 0 ? 0 : cell.min
    case "max":
      return cell.numbers === 0 ? 0 : cell.max
    case "sum":
      return cell.sum
  }
}

/** 3D bars over a x/y grid, with the height aggregated from a z column. */
export function buildBar3DData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  zIndex: number,
  aggregation: Aggregation,
  maxCategories = MAX_BAR3D_CATEGORIES,
): Bar3DData | null {
  const cells = new Map<string, Cell>()
  const xCounts = new Map<string, number>()
  const yCounts = new Map<string, number>()

  for (const row of table.rows) {
    const x = row[xIndex] ?? NULL_CELL
    const y = row[yIndex] ?? NULL_CELL
    xCounts.set(x, (xCounts.get(x) ?? 0) + 1)
    yCounts.set(y, (yCounts.get(y) ?? 0) + 1)
    const key = `${x}\u0000${y}`
    const cell = cells.get(key) ?? {
      rows: 0,
      numbers: 0,
      sum: 0,
      min: Number.POSITIVE_INFINITY,
      max: Number.NEGATIVE_INFINITY,
    }
    cell.rows += 1
    const number = cellNumber(row[zIndex] ?? NULL_CELL)
    if (number !== null) {
      cell.numbers += 1
      cell.sum += number
      cell.min = Math.min(cell.min, number)
      cell.max = Math.max(cell.max, number)
    }
    cells.set(key, cell)
  }
  if (cells.size === 0) return null

  const rank = (counts: Map<string, number>) =>
    [...counts.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, maxCategories)
      .map(([label]) => label)
  const xLabels = rank(xCounts)
  const yLabels = rank(yCounts)
  const xPosition = new Map(xLabels.map((label, index) => [label, index]))
  const yPosition = new Map(yLabels.map((label, index) => [label, index]))
  const values: [number, number, number][] = []

  for (const [key, cell] of cells) {
    const [x = "", y = ""] = key.split("\u0000")
    const xIndexValue = xPosition.get(x)
    const yIndexValue = yPosition.get(y)
    if (xIndexValue === undefined || yIndexValue === undefined) continue
    values.push([xIndexValue, yIndexValue, cellHeight(cell, aggregation)])
  }

  return { kind: "bar3d", xLabels, yLabels, values }
}

export type SurfaceData = {
  readonly kind: "surface"
  /** [x, y, average z] per filled grid cell. */
  readonly points: readonly (readonly [number, number, number])[]
}

function binIndex(value: number, min: number, max: number, bins: number): number {
  if (max === min) return 0

  return Math.max(0, Math.min(bins - 1, Math.floor(((value - min) / (max - min)) * bins)))
}

/** Binned numeric surface: x/y grid cells colored by the average z. */
export function buildSurfaceData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  zIndex: number,
  bins = MAX_SURFACE_BINS,
): SurfaceData | null {
  const triples: [number, number, number][] = []

  for (const row of table.rows) {
    const x = cellNumber(row[xIndex] ?? NULL_CELL)
    const y = cellNumber(row[yIndex] ?? NULL_CELL)
    const z = cellNumber(row[zIndex] ?? NULL_CELL)
    if (x !== null && y !== null && z !== null) triples.push([x, y, z])
  }
  if (triples.length === 0) return null

  const xs = triples.map(([x]) => x)
  const ys = triples.map(([, y]) => y)
  const xRange = extent(xs)
  const yRange = extent(ys)
  const minX = xRange?.[0] ?? 0
  const maxX = xRange?.[1] ?? 0
  const minY = yRange?.[0] ?? 0
  const maxY = yRange?.[1] ?? 0
  const widthX = (maxX - minX) / bins
  const widthY = (maxY - minY) / bins
  const cells = new Map<string, { sum: number; count: number }>()

  for (const [x, y, z] of triples) {
    const bx = binIndex(x, minX, maxX, bins)
    const by = binIndex(y, minY, maxY, bins)
    const key = `${bx}\u0000${by}`
    const cell = cells.get(key) ?? { sum: 0, count: 0 }
    cell.sum += z
    cell.count += 1
    cells.set(key, cell)
  }

  const points: [number, number, number][] = []
  for (const [key, cell] of cells) {
    const [bx = 0, by = 0] = key.split("\u0000").map(Number)
    points.push([minX + (bx + 0.5) * widthX, minY + (by + 0.5) * widthY, cell.sum / cell.count])
  }

  return { kind: "surface", points }
}
