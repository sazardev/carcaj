import type { QueryTable } from "./arrow"

export const NULL_CELL = "∅"

const MAX_BAR_CATEGORIES = 20
const MAX_DONUT_SLICES = 12
const HISTOGRAM_BINS = 20
const TOP_VALUES = 8

export type ColumnKind = "numeric" | "categorical"

export type ChartType =
  | "bar"
  | "line"
  | "area"
  | "donut"
  | "scatter"
  | "histogram"
  | "box"
  | "heatmap"
  | "kpi"
  | "radar"
  | "sankey"
  | "treemap"
  | "sunburst"
  | "funnel"
  | "gauge"
  | "candlestick"
  | "parallel"
  | "polar"
  | "themeriver"
  | "geo"
  | "scatter3d"
  | "bar3d"
  | "surface"

export type Aggregation = "sum" | "avg" | "count" | "min" | "max"

export const AGGREGATION_LABELS: Record<Aggregation, string> = {
  sum: "Suma",
  avg: "Media",
  count: "Conteo",
  min: "Mínimo",
  max: "Máximo",
}

export type ChartConfig = {
  readonly type: ChartType
  readonly xIndex: number
  readonly yIndex: number
  readonly aggregation: Aggregation
}

export type CategorySeries = {
  readonly kind: "category"
  readonly labels: readonly string[]
  readonly values: readonly number[]
  readonly truncated: boolean
}

export type ScatterSeries = {
  readonly kind: "scatter"
  readonly points: readonly (readonly [number, number])[]
}

export type HistogramSeries = {
  readonly kind: "histogram"
  readonly labels: readonly string[]
  readonly values: readonly number[]
}

export type KpiSeries = {
  readonly kind: "kpi"
  readonly label: string
  readonly value: string
}

export type ChartSeries = CategorySeries | ScatterSeries | HistogramSeries | KpiSeries

export type TopValue = {
  readonly value: string
  readonly count: number
}

export type HistogramBin = {
  readonly start: number
  readonly end: number
  readonly count: number
}

export type ColumnProfile = {
  readonly name: string
  readonly type: string
  readonly kind: ColumnKind
  readonly total: number
  readonly present: number
  readonly missing: number
  readonly distinct: number
  readonly min: number | null
  readonly max: number | null
  readonly mean: number | null
  readonly top: readonly TopValue[]
  readonly histogram: readonly HistogramBin[]
}

const numberFormat = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 4 })
const compactFormat = new Intl.NumberFormat("es-ES", {
  notation: "compact",
  maximumFractionDigits: 1,
})

export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

export function formatCompact(value: number): string {
  return compactFormat.format(value)
}

export function isNullCell(cell: string): boolean {
  return cell === NULL_CELL
}

export function cellNumber(cell: string): number | null {
  if (isNullCell(cell)) return null
  const trimmed = cell.trim()
  if (trimmed === "") return null
  const value = Number(trimmed)

  return Number.isFinite(value) ? value : null
}

export function classifyColumn(table: QueryTable, index: number): ColumnKind {
  let seen = 0

  for (const row of table.rows) {
    const cell = row[index]
    if (cell === undefined || isNullCell(cell)) continue
    seen += 1
    if (cellNumber(cell) === null) return "categorical"
  }

  return seen > 0 ? "numeric" : "categorical"
}

function numericValues(table: QueryTable, index: number): number[] {
  const values: number[] = []

  for (const row of table.rows) {
    const cell = row[index]
    if (cell === undefined) continue
    const value = cellNumber(cell)
    if (value !== null) values.push(value)
  }

  return values
}

function histogram(numbers: readonly number[], bins = HISTOGRAM_BINS): HistogramBin[] {
  if (numbers.length === 0) return []

  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const number of numbers) {
    if (number < min) min = number
    if (number > max) max = number
  }

  if (min === max) {
    return [{ start: min, end: max, count: numbers.length }]
  }

  const width = (max - min) / bins
  const counts = new Array<number>(bins).fill(0)
  for (const number of numbers) {
    const index = Math.min(bins - 1, Math.floor((number - min) / width))
    counts[index] = (counts[index] ?? 0) + 1
  }

  return counts.map((count, index) => ({
    start: min + index * width,
    end: min + (index + 1) * width,
    count,
  }))
}

export function profileColumn(table: QueryTable, index: number): ColumnProfile {
  const column = table.columns[index]
  const cells = table.rows.map((row) => row[index] ?? NULL_CELL)
  const present = cells.filter((cell) => !isNullCell(cell))
  const counts = new Map<string, number>()
  for (const cell of present) {
    counts.set(cell, (counts.get(cell) ?? 0) + 1)
  }

  const top = [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, TOP_VALUES)
    .map(([value, count]) => ({ value, count }))

  const kind = classifyColumn(table, index)
  const numbers = kind === "numeric" ? numericValues(table, index) : []
  const sum = numbers.reduce((total, number) => total + number, 0)

  return {
    name: column?.name ?? `columna ${index + 1}`,
    type: column?.type ?? "desconocido",
    kind,
    total: cells.length,
    present: present.length,
    missing: cells.length - present.length,
    distinct: counts.size,
    min: numbers.length > 0 ? Math.min(...numbers) : null,
    max: numbers.length > 0 ? Math.max(...numbers) : null,
    mean: numbers.length > 0 ? sum / numbers.length : null,
    top,
    histogram: histogram(numbers),
  }
}

type Group = {
  rows: number
  numbers: number
  sum: number
  min: number
  max: number
}

function emptyGroup(): Group {
  return {
    rows: 0,
    numbers: 0,
    sum: 0,
    min: Number.POSITIVE_INFINITY,
    max: Number.NEGATIVE_INFINITY,
  }
}

function groupValue(group: Group, aggregation: Aggregation): number {
  switch (aggregation) {
    case "count":
      return group.rows
    case "avg":
      return group.numbers === 0 ? 0 : group.sum / group.numbers
    case "min":
      return group.numbers === 0 ? 0 : group.min
    case "max":
      return group.numbers === 0 ? 0 : group.max
    case "sum":
      return group.sum
  }
}

export function defaultConfig(table: QueryTable): ChartConfig {
  const kinds = table.columns.map((_, index) => classifyColumn(table, index))
  const numeric = kinds.indexOf("numeric")
  const categorical = kinds.indexOf("categorical")

  return {
    type: "bar",
    xIndex: Math.max(categorical, 0),
    yIndex: Math.max(numeric, 0),
    aggregation: numeric >= 0 ? "sum" : "count",
  }
}

export function buildChart(table: QueryTable, config: ChartConfig): ChartSeries | null {
  const xColumn = table.columns[config.xIndex]
  const yColumn = table.columns[config.yIndex]
  if (xColumn === undefined || yColumn === undefined) return null

  if (config.type === "histogram") {
    const numbers = numericValues(table, config.xIndex)
    if (numbers.length === 0) return null
    const bins = histogram(numbers)

    return {
      kind: "histogram",
      labels: bins.map((bin) => formatCompact(bin.start)),
      values: bins.map((bin) => bin.count),
    }
  }

  if (config.type === "scatter") {
    const points: [number, number][] = []
    for (const row of table.rows) {
      const x = cellNumber(row[config.xIndex] ?? NULL_CELL)
      const y = cellNumber(row[config.yIndex] ?? NULL_CELL)
      if (x !== null && y !== null) points.push([x, y])
    }
    if (points.length === 0) return null

    return { kind: "scatter", points }
  }

  if (config.type === "kpi") {
    const numbers = numericValues(table, config.yIndex)
    const group: Group = {
      rows: table.rows.length,
      numbers: numbers.length,
      sum: numbers.reduce((total, number) => total + number, 0),
      min: numbers.length > 0 ? Math.min(...numbers) : 0,
      max: numbers.length > 0 ? Math.max(...numbers) : 0,
    }

    return {
      kind: "kpi",
      label: `${AGGREGATION_LABELS[config.aggregation]} · ${yColumn.name}`,
      value: formatNumber(groupValue(group, config.aggregation)),
    }
  }

  const groups = new Map<string, Group>()
  for (const row of table.rows) {
    const label = row[config.xIndex] ?? NULL_CELL
    const group = groups.get(label) ?? emptyGroup()
    group.rows += 1
    const number = cellNumber(row[config.yIndex] ?? NULL_CELL)
    if (number !== null) {
      group.numbers += 1
      group.sum += number
      group.min = Math.min(group.min, number)
      group.max = Math.max(group.max, number)
    }
    groups.set(label, group)
  }

  let entries = [...groups.entries()].map(([label, group]) => ({
    label,
    value: groupValue(group, config.aggregation),
  }))

  const xIsNumeric = classifyColumn(table, config.xIndex) === "numeric"
  const sortByX =
    xIsNumeric && (config.type === "line" || config.type === "area" || config.type === "bar")

  if (config.type === "donut") {
    entries.sort((left, right) => right.value - left.value)
  } else if (sortByX) {
    entries.sort((left, right) => Number(left.label) - Number(right.label))
  } else if (config.type === "bar") {
    entries.sort((left, right) => right.value - left.value)
  }

  let truncated = false
  if (config.type === "donut" && entries.length > MAX_DONUT_SLICES) {
    const rest = entries.slice(MAX_DONUT_SLICES)
    entries = entries.slice(0, MAX_DONUT_SLICES)
    entries.push({ label: "Otros", value: rest.reduce((total, entry) => total + entry.value, 0) })
    truncated = true
  } else if (config.type === "bar" && entries.length > MAX_BAR_CATEGORIES) {
    entries = entries.slice(0, MAX_BAR_CATEGORIES)
    truncated = true
  }
  if (entries.length === 0) return null

  return {
    kind: "category",
    labels: entries.map((entry) => entry.label),
    values: entries.map((entry) => entry.value),
    truncated,
  }
}
