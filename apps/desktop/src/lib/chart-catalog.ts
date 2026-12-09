//! Chart type catalog: every visualization the chart panel offers.

import { ADVANCED_ENTRIES } from "./chart-catalog-advanced"
import { BASIC_ENTRIES } from "./chart-catalog-basic"
import type { ChartMeta } from "./chart-catalog-meta"
import { THREE_ENTRIES } from "./chart-catalog-three"
import type { ChartType } from "./chart-data"

export type { ChartGroup, ChartMeta, ColumnRequirement } from "./chart-catalog-meta"
export { CHART_GROUP_LABELS } from "./chart-catalog-meta"

/** Every chart type, grouped by family. */
export const CHART_TYPES: readonly ChartMeta[] = [
  ...BASIC_ENTRIES,
  ...ADVANCED_ENTRIES,
  ...THREE_ENTRIES,
]

const DEFAULT_META: ChartMeta = {
  type: "bar",
  label: "Barras",
  group: "basic",
  x: "any",
  y: "any",
  z: "none",
  aggregation: true,
}

export function chartMeta(type: ChartType): ChartMeta {
  return CHART_TYPES.find((entry) => entry.type === type) ?? DEFAULT_META
}
