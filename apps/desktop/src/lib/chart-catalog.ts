import type { ChartType } from "./chart-data"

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

export const CHART_TYPES: readonly ChartMeta[] = [
  {
    type: "bar",
    label: "Barras",
    group: "basic",
    x: "any",
    y: "any",
    z: "none",
    aggregation: true,
  },
  {
    type: "line",
    label: "Líneas",
    group: "basic",
    x: "any",
    y: "any",
    z: "none",
    aggregation: true,
  },
  { type: "area", label: "Área", group: "basic", x: "any", y: "any", z: "none", aggregation: true },
  {
    type: "donut",
    label: "Dona",
    group: "basic",
    x: "any",
    y: "any",
    z: "none",
    aggregation: true,
  },
  {
    type: "scatter",
    label: "Dispersión",
    group: "basic",
    x: "numeric",
    y: "numeric",
    z: "none",
    aggregation: false,
  },
  {
    type: "histogram",
    label: "Histograma",
    group: "basic",
    x: "numeric",
    y: "none",
    z: "none",
    aggregation: false,
  },
  {
    type: "box",
    label: "Caja",
    group: "basic",
    x: "any",
    y: "numeric",
    z: "none",
    aggregation: false,
  },
  {
    type: "heatmap",
    label: "Heatmap",
    group: "basic",
    x: "any",
    y: "any",
    z: "none",
    aggregation: false,
  },
  { type: "kpi", label: "KPI", group: "basic", x: "none", y: "any", z: "none", aggregation: true },
  {
    type: "radar",
    label: "Radar",
    group: "advanced",
    x: "any",
    y: "none",
    z: "none",
    aggregation: false,
  },
  {
    type: "sankey",
    label: "Sankey",
    group: "advanced",
    x: "any",
    y: "any",
    z: "none",
    aggregation: false,
  },
  {
    type: "treemap",
    label: "Treemap",
    group: "advanced",
    x: "any",
    y: "any",
    z: "none",
    aggregation: false,
  },
  {
    type: "sunburst",
    label: "Sunburst",
    group: "advanced",
    x: "any",
    y: "any",
    z: "none",
    aggregation: false,
  },
  {
    type: "funnel",
    label: "Embudo",
    group: "advanced",
    x: "any",
    y: "any",
    z: "none",
    aggregation: true,
  },
  {
    type: "gauge",
    label: "Gauge",
    group: "advanced",
    x: "none",
    y: "numeric",
    z: "none",
    aggregation: true,
  },
  {
    type: "candlestick",
    label: "Velas",
    group: "advanced",
    x: "any",
    y: "numeric",
    z: "none",
    aggregation: false,
  },
  {
    type: "parallel",
    label: "Paralelas",
    group: "advanced",
    x: "none",
    y: "none",
    z: "none",
    aggregation: false,
  },
  {
    type: "polar",
    label: "Polar",
    group: "advanced",
    x: "any",
    y: "any",
    z: "none",
    aggregation: true,
  },
  {
    type: "themeriver",
    label: "Río temático",
    group: "advanced",
    x: "any",
    y: "none",
    z: "none",
    aggregation: false,
  },
  {
    type: "geo",
    label: "Mapa",
    group: "advanced",
    x: "numeric",
    y: "numeric",
    z: "none",
    aggregation: false,
  },
  {
    type: "scatter3d",
    label: "Dispersión 3D",
    group: "three",
    x: "numeric",
    y: "numeric",
    z: "numeric",
    aggregation: false,
  },
  {
    type: "bar3d",
    label: "Barras 3D",
    group: "three",
    x: "any",
    y: "any",
    z: "any",
    aggregation: true,
  },
  {
    type: "surface",
    label: "Superficie 3D",
    group: "three",
    x: "numeric",
    y: "numeric",
    z: "numeric",
    aggregation: false,
  },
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
