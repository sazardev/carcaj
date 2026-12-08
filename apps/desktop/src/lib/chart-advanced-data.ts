import type { QueryTable } from "./arrow"
import {
  AGGREGATION_LABELS,
  type Aggregation,
  cellNumber,
  classifyColumn,
  extent,
  NULL_CELL,
} from "./chart-data"

const MAX_RADAR_SERIES = 8
const MAX_SANKEY_LINKS = 24
const MAX_HIERARCHY_GROUPS = 12
const MAX_CANDLES = 60
const MAX_PARALLEL_ROWS = 200

function numericIndices(table: QueryTable): number[] {
  return table.columns
    .map((_, index) => index)
    .filter((index) => classifyColumn(table, index) === "numeric")
}

function maxAbs(values: readonly number[]): number {
  return values.reduce((max, value) => Math.max(max, Math.abs(value)), 0)
}

export type RadarData = {
  readonly kind: "radar"
  readonly indicators: readonly { readonly name: string; readonly max: number }[]
  readonly series: readonly { readonly name: string; readonly values: readonly number[] }[]
}

/** One radar polygon per row, with a numeric indicator per numeric column. */
export function buildRadarData(
  table: QueryTable,
  labelIndex: number,
  maxSeries = MAX_RADAR_SERIES,
): RadarData | null {
  const columns = numericIndices(table)
  if (columns.length < 3) return null
  const rows = table.rows.slice(0, maxSeries)
  if (rows.length === 0) return null

  const indicators = columns.map((index) => {
    const values = rows
      .map((row) => cellNumber(row[index] ?? NULL_CELL))
      .filter((value): value is number => value !== null)

    return {
      name: table.columns[index]?.name ?? `columna ${index + 1}`,
      max: Math.max(1, maxAbs(values) * 1.1),
    }
  })
  const series = rows.map((row) => ({
    name: row[labelIndex] ?? NULL_CELL,
    values: columns.map((index) => cellNumber(row[index] ?? NULL_CELL) ?? 0),
  }))

  return { kind: "radar", indicators, series }
}

export type SankeyData = {
  readonly kind: "sankey"
  readonly nodes: readonly { readonly name: string }[]
  readonly links: readonly {
    readonly source: string
    readonly target: string
    readonly value: number
  }[]
}

/** Flow counts from one column to another, keeping the heaviest links. */
export function buildSankeyData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  maxLinks = MAX_SANKEY_LINKS,
): SankeyData | null {
  const flows = new Map<string, number>()

  for (const row of table.rows) {
    const source = row[xIndex] ?? NULL_CELL
    const target = row[yIndex] ?? NULL_CELL
    const key = `${source}\u0000${target}`
    flows.set(key, (flows.get(key) ?? 0) + 1)
  }

  const top = [...flows.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, maxLinks)
    .map(([key, value]) => {
      const [source = "", target = ""] = key.split("\u0000")

      return { source, target, value }
    })
  if (top.length === 0) return null

  const sources = new Set(top.map((link) => link.source))
  const links = top.map((link) => ({
    source: link.source,
    target: sources.has(link.target) ? `${link.target} (destino)` : link.target,
    value: link.value,
  }))
  const nodes = [...new Set(links.flatMap((link) => [link.source, link.target]))].map((name) => ({
    name,
  }))

  return { kind: "sankey", nodes, links }
}

export type HierarchyNode = {
  readonly name: string
  readonly value?: number
  readonly children?: readonly HierarchyNode[]
}

/** Two-level x → y hierarchy with pair counts, for treemap and sunburst. */
export function buildHierarchyData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  maxGroups = MAX_HIERARCHY_GROUPS,
): HierarchyNode[] {
  const groups = new Map<string, Map<string, number>>()

  for (const row of table.rows) {
    const parent = row[xIndex] ?? NULL_CELL
    const child = row[yIndex] ?? NULL_CELL
    const children = groups.get(parent) ?? new Map<string, number>()
    children.set(child, (children.get(child) ?? 0) + 1)
    groups.set(parent, children)
  }

  const total = (children: Map<string, number>) =>
    [...children.values()].reduce((sum, value) => sum + value, 0)

  return [...groups.entries()]
    .sort((left, right) => total(right[1]) - total(left[1]))
    .slice(0, maxGroups)
    .map(([name, children]) => ({
      name,
      children: [...children.entries()]
        .sort((left, right) => right[1] - left[1])
        .map(([child, value]) => ({ name: child, value })),
    }))
}

export type GaugeData = {
  readonly kind: "gauge"
  readonly label: string
  readonly value: number
  readonly min: number
  readonly max: number
}

/** Single aggregated value with the observed range, for the gauge. */
export function buildGaugeData(
  table: QueryTable,
  yIndex: number,
  aggregation: Aggregation,
): GaugeData | null {
  const numbers = table.rows
    .map((row) => cellNumber(row[yIndex] ?? NULL_CELL))
    .filter((value): value is number => value !== null)
  if (numbers.length === 0 && aggregation !== "count") return null

  const sum = numbers.reduce((total, value) => total + value, 0)
  const range = extent(numbers)
  const min = range?.[0] ?? 0
  const max = range?.[1] ?? 0
  const value =
    aggregation === "count"
      ? table.rows.length
      : aggregation === "avg"
        ? sum / numbers.length
        : aggregation === "min"
          ? min
          : aggregation === "max"
            ? max
            : sum
  const low = Math.min(0, min)

  return {
    kind: "gauge",
    label: `${AGGREGATION_LABELS[aggregation]} · ${table.columns[yIndex]?.name ?? "valor"}`,
    value,
    min: low,
    max: max === low ? low + 1 : max,
  }
}

export type CandlestickData = {
  readonly kind: "candlestick"
  readonly labels: readonly string[]
  /** [open, close, low, high] per group. */
  readonly values: readonly (readonly [number, number, number, number])[]
}

/** OHLC per x category: first, last, min and max of the y values in the group. */
export function buildCandlestickData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  maxGroups = MAX_CANDLES,
): CandlestickData | null {
  const groups = new Map<string, number[]>()

  for (const row of table.rows) {
    const value = cellNumber(row[yIndex] ?? NULL_CELL)
    if (value === null) continue
    const label = row[xIndex] ?? NULL_CELL
    const bucket = groups.get(label) ?? []
    bucket.push(value)
    groups.set(label, bucket)
  }

  const numericX = classifyColumn(table, xIndex) === "numeric"
  const entries = [...groups.entries()]
    .sort((left, right) =>
      numericX ? Number(left[0]) - Number(right[0]) : left[0].localeCompare(right[0]),
    )
    .slice(0, maxGroups)
  const labels: string[] = []
  const values: [number, number, number, number][] = []

  for (const [label, numbers] of entries) {
    const [open = 0] = numbers
    const close = numbers.at(-1) ?? open
    const range = extent(numbers)
    labels.push(label)
    values.push([open, close, range?.[0] ?? open, range?.[1] ?? open])
  }

  return values.length === 0 ? null : { kind: "candlestick", labels, values }
}

export type ParallelData = {
  readonly kind: "parallel"
  readonly dimensions: readonly {
    readonly name: string
    readonly min: number
    readonly max: number
  }[]
  readonly rows: readonly (readonly number[])[]
}

/** Every numeric column as a parallel axis, one line per complete row. */
export function buildParallelData(
  table: QueryTable,
  maxRows = MAX_PARALLEL_ROWS,
): ParallelData | null {
  const columns = numericIndices(table)
  if (columns.length < 2) return null
  const rows: number[][] = []

  for (const row of table.rows) {
    const values = columns.map((index) => cellNumber(row[index] ?? NULL_CELL))
    if (values.some((value) => value === null)) continue
    rows.push(values as number[])
    if (rows.length >= maxRows) break
  }
  if (rows.length === 0) return null

  const dimensions = columns.map((index, position) => {
    const values = rows.map((row) => row[position] ?? 0)
    const range = extent(values)

    return {
      name: table.columns[index]?.name ?? `columna ${index + 1}`,
      min: range?.[0] ?? 0,
      max: range?.[1] ?? 0,
    }
  })

  return { kind: "parallel", dimensions, rows }
}

export type ThemeRiverData = {
  readonly kind: "themeriver"
  /** [time, value, series] triples. */
  readonly points: readonly (readonly [string, number, string])[]
  readonly series: readonly string[]
}

/** Time on x and every other numeric column as a river series. */
export function buildThemeRiverData(
  table: QueryTable,
  xIndex: number,
  maxSeries = 6,
): ThemeRiverData | null {
  const columns = numericIndices(table)
    .filter((index) => index !== xIndex)
    .slice(0, maxSeries)
  if (columns.length === 0 || table.rows.length === 0) return null

  const numericX = classifyColumn(table, xIndex) === "numeric"
  const rows = [...table.rows].sort((left, right) => {
    const a = left[xIndex] ?? NULL_CELL
    const b = right[xIndex] ?? NULL_CELL

    return numericX ? Number(a) - Number(b) : a.localeCompare(b)
  })
  const series = columns.map((index) => table.columns[index]?.name ?? `columna ${index + 1}`)
  const seriesValues = series.map(() => new Map<string, number>())
  const pairs = columns.map((index, position) => [index, position] as const)

  for (const row of rows) {
    const time = row[xIndex] ?? NULL_CELL
    for (const [index, position] of pairs) {
      const value = cellNumber(row[index] ?? NULL_CELL)
      const values = seriesValues[position]
      if (value === null || values === undefined) continue
      values.set(time, (values.get(time) ?? 0) + value)
    }
  }
  const points: [string, number, string][] = []
  seriesValues.forEach((values, position) => {
    for (const [time, value] of values) points.push([time, value, series[position] ?? ""])
  })

  return points.length === 0 ? null : { kind: "themeriver", points, series }
}

export type StackedData = {
  readonly kind: "stacked"
  readonly labels: readonly string[]
  readonly series: readonly { readonly name: string; readonly values: readonly number[] }[]
}

/** Counts of x/y pairs as stacked series, capped by frequency. */
export function buildStackedData(
  table: QueryTable,
  xIndex: number,
  yIndex: number,
  maxSeries = 6,
  maxLabels = 16,
): StackedData | null {
  const cells = new Map<string, number>()
  const xCounts = new Map<string, number>()
  const yCounts = new Map<string, number>()

  for (const row of table.rows) {
    const x = row[xIndex] ?? NULL_CELL
    const y = row[yIndex] ?? NULL_CELL
    xCounts.set(x, (xCounts.get(x) ?? 0) + 1)
    yCounts.set(y, (yCounts.get(y) ?? 0) + 1)
    const key = `${x}\u0000${y}`
    cells.set(key, (cells.get(key) ?? 0) + 1)
  }
  if (cells.size === 0) return null

  const rank = (counts: Map<string, number>, limit: number) =>
    [...counts.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, limit)
      .map(([label]) => label)
  const labels = rank(xCounts, maxLabels)
  const series = rank(yCounts, maxSeries)
  const values = series.map((name) => {
    const map = new Map(labels.map((label) => [label, 0]))
    for (const [key, count] of cells) {
      const [x = "", y = ""] = key.split("\u0000")
      if (y === name && map.has(x)) map.set(x, count)
    }

    return { name, values: labels.map((label) => map.get(label) ?? 0) }
  })

  return { kind: "stacked", labels, series: values }
}
