import type { ChartType } from "./chart-data"

//! Chart catalog types and labels.

export type ChartGroup = "basic" | "advanced" | "three"

/** What kind of column a control accepts. */
export type ColumnRequirement = "none" | "any" | "numeric" | "category"

export type ChartMeta = {
  readonly type: ChartType
  readonly label: string
  readonly group: ChartGroup
  readonly x: ColumnRequirement
  readonly y: ColumnRequirement
  readonly z: ColumnRequirement
  readonly aggregation: boolean
}

export const CHART_GROUP_LABELS: Record<ChartGroup, string> = {
  basic: "Básicos",
  advanced: "Avanzados",
  three: "3D",
}
