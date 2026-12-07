//! Column profiling: one pass per column for the profile and the statistics.

import type { QueryTable } from "./arrow"
import {
  type ColumnKind,
  type ColumnProfile,
  cellNumber,
  extent,
  histogram,
  isNullCell,
  NULL_CELL,
} from "./chart-data"

const TOP_VALUES = 8

export function profileColumn(table: QueryTable, index: number): ColumnProfile {
  return profileColumnDetailed(table, index).profile
}

/** Profile plus the numeric values, collected in a single pass. */
export type DetailedProfile = {
  readonly profile: ColumnProfile
  readonly numbers: readonly number[]
}

export function profileColumnDetailed(table: QueryTable, index: number): DetailedProfile {
  const column = table.columns[index]
  const counts = new Map<string, number>()
  const numbers: number[] = []
  let total = 0
  let present = 0
  let seen = 0
  let hasNonNumeric = false

  for (const row of table.rows) {
    total += 1
    const cell = row[index] ?? NULL_CELL
    if (isNullCell(cell)) continue
    present += 1
    seen += 1
    counts.set(cell, (counts.get(cell) ?? 0) + 1)
    const number = cellNumber(cell)
    if (number === null) hasNonNumeric = true
    else numbers.push(number)
  }

  const kind: ColumnKind = seen > 0 && !hasNonNumeric ? "numeric" : "categorical"
  const top = [...counts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, TOP_VALUES)
    .map(([value, count]) => ({ value, count }))
  const sum = numbers.reduce((running, number) => running + number, 0)
  const range = extent(numbers)

  return {
    profile: {
      name: column?.name ?? `columna ${index + 1}`,
      type: column?.type ?? "desconocido",
      kind,
      total,
      present,
      missing: total - present,
      distinct: counts.size,
      min: range?.[0] ?? null,
      max: range?.[1] ?? null,
      mean: numbers.length > 0 ? sum / numbers.length : null,
      top,
      histogram: histogram(numbers),
    },
    numbers,
  }
}
