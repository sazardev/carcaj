import type { QueryTable } from "./arrow"
import { type ColumnKind, cellNumber, classifyColumn, profileColumn } from "./chart-data"

/** Descriptive statistics of one result column. */
export type ColumnStatistics = {
  readonly name: string
  readonly type: string
  readonly kind: ColumnKind
  readonly count: number
  readonly nulls: number
  readonly distinct: number
  readonly min: number | null
  readonly q1: number | null
  readonly median: number | null
  readonly mean: number | null
  readonly q3: number | null
  readonly max: number | null
  readonly stdDev: number | null
}

/** Linear-interpolated quantile over an ascending list. */
export function quantile(sorted: readonly number[], fraction: number): number | null {
  if (sorted.length === 0) return null

  const position = (sorted.length - 1) * fraction
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  const low = sorted[lower] ?? 0
  const high = sorted[upper] ?? low

  return low + (high - low) * (position - lower)
}

function numericValues(table: QueryTable, index: number): number[] {
  const values: number[] = []

  for (const row of table.rows) {
    const value = cellNumber(row[index] ?? "∅")
    if (value !== null) values.push(value)
  }

  return values
}

function standardDeviation(values: readonly number[], mean: number): number | null {
  if (values.length < 2) return null

  const variance =
    values.reduce((total, value) => total + (value - mean) ** 2, 0) / (values.length - 1)

  return Math.sqrt(variance)
}

/** Summarizes every column of a result (numeric stats only for numeric ones). */
export function summarizeColumns(table: QueryTable): ColumnStatistics[] {
  return table.columns.map((column, index) => {
    const profile = profileColumn(table, index)
    const values = classifyColumn(table, index) === "numeric" ? numericValues(table, index) : []
    values.sort((left, right) => left - right)
    const mean = profile.mean

    return {
      name: column.name,
      type: column.type,
      kind: profile.kind,
      count: profile.present,
      nulls: profile.missing,
      distinct: profile.distinct,
      min: profile.min,
      q1: quantile(values, 0.25),
      median: quantile(values, 0.5),
      mean,
      q3: quantile(values, 0.75),
      max: profile.max,
      stdDev: mean === null ? null : standardDeviation(values, mean),
    }
  })
}
