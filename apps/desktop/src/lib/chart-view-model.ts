//! Shared chart view model: configuration, result and small helpers.

import type { EChartsOption } from "echarts"

import type { Aggregation, ChartType } from "./chart-data"

export type ChartConfig = {
  readonly type: ChartType
  readonly xIndex: number
  readonly yIndex: number
  readonly zIndex: number
  readonly aggregation: Aggregation
}

export type ChartView =
  | { readonly kind: "kpi"; readonly label: string; readonly value: string }
  | {
      readonly kind: "chart"
      readonly option: EChartsOption
      readonly label: string
      readonly exportText: string
      readonly three: boolean
    }
  | { readonly kind: "empty"; readonly label: string }

export function empty(label: string): ChartView {
  return { kind: "empty", label }
}

export function chart(
  option: EChartsOption,
  label: string,
  exportText: string,
  three = false,
): ChartView {
  return { kind: "chart", option, label, exportText, three }
}

export const CARTESIAN: readonly ChartType[] = ["bar", "line", "area", "histogram"]

/** Variants that reuse a basic series but render differently. */
export const BASE_TYPES: Partial<Record<ChartType, ChartType>> = {
  pie: "bar",
  rose: "bar",
  hbar: "bar",
  stepLine: "line",
  smoothLine: "line",
  polarLine: "bar",
  polarScatter: "scatter",
  effectScatter: "scatter",
  lollipop: "bar",
  waterfall: "bar",
  scatterGL: "scatter",
  sparkline: "line",
  smoothArea: "area",
  semiDonut: "bar",
  polarArea: "bar",
  histogramLine: "histogram",
  horizontalHistogram: "histogram",
  polarHistogram: "histogram",
  bubble: "scatter",
}
