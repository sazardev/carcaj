import type { EChartsOption } from "echarts"

import type { QueryTable } from "./arrow"
import { buildBar3DData, buildScatter3DData, buildSurfaceData } from "./chart-3d-data"
import { buildBar3DOption, buildScatter3DOption, buildSurfaceOption } from "./chart-3d-options"
import {
  buildCandlestickData,
  buildGaugeData,
  buildHierarchyData,
  buildParallelData,
  buildRadarData,
  buildSankeyData,
  buildStackedData,
  buildThemeRiverData,
} from "./chart-advanced-data"
import {
  buildCandlestickOption,
  buildFunnelOption,
  buildGaugeOption,
  buildGraphOption,
  buildHierarchyOption,
  buildParallelOption,
  buildPolarOption,
  buildRadarOption,
  buildSankeyOption,
  buildStackedOption,
  buildThemeRiverOption,
  buildTreeOption,
} from "./chart-advanced-options"
import { type Aggregation, buildChart, type ChartType } from "./chart-data"
import { seriesToTsv } from "./chart-export"
import { buildGeoData, buildGeoOption } from "./chart-geo"
import {
  buildBoxOption,
  buildChartOption,
  buildHeatmapOption,
  type ChartTheme,
} from "./chart-options"
import {
  buildEffectScatterOption,
  buildHorizontalBarOption,
  buildLineVariantOption,
  buildLollipopOption,
  buildPieOption,
  buildPolarLineOption,
  buildPolarScatterOption,
  buildRingGaugeOption,
  buildScatterGLOption,
  buildWaterfallOption,
} from "./chart-options-variants"
import { buildBoxData, buildHeatmapData } from "./chart-statistics"
import { withDataZoom } from "./chart-zoom"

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

const CARTESIAN: readonly ChartType[] = ["bar", "line", "area", "histogram"]

/** Variants that reuse a basic series but render differently. */
const BASE_TYPES: Partial<Record<ChartType, ChartType>> = {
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
}

function empty(label: string): ChartView {
  return { kind: "empty", label }
}

function chart(option: EChartsOption, label: string, exportText: string, three = false): ChartView {
  return { kind: "chart", option, label, exportText, three }
}

/** Resolves a chart type plus column picks into a renderable view. */
export function buildChartView(
  table: QueryTable,
  config: ChartConfig,
  theme: ChartTheme,
): ChartView {
  const xName = table.columns[config.xIndex]?.name ?? "X"
  const yName = table.columns[config.yIndex]?.name ?? "Y"
  const zName = table.columns[config.zIndex]?.name ?? "Z"

  if (config.type === "box") {
    const data = buildBoxData(table, config.xIndex, config.yIndex)
    if (data === null) return empty("No hay datos numéricos para la caja.")

    return chart(buildBoxOption(data, theme), `Caja de ${yName} por ${xName}`, seriesToTsv(data))
  }

  if (config.type === "heatmap") {
    const data = buildHeatmapData(table, config.xIndex, config.yIndex)
    if (data === null) return empty("No hay datos para el mapa de calor.")

    return chart(
      buildHeatmapOption(data, theme),
      `Mapa de calor de ${xName} y ${yName}`,
      seriesToTsv(data),
    )
  }

  if (config.type === "radar") {
    const data = buildRadarData(table, config.xIndex)
    if (data === null) return empty("El radar necesita al menos 3 columnas numéricas.")

    return chart(buildRadarOption(data, theme), `Radar por ${xName}`, seriesToTsv(data))
  }

  if (config.type === "sankey") {
    const data = buildSankeyData(table, config.xIndex, config.yIndex)
    if (data === null) return empty("No hay flujos entre las columnas elegidas.")

    return chart(buildSankeyOption(data, theme), `Flujo de ${xName} a ${yName}`, seriesToTsv(data))
  }

  if (config.type === "treemap" || config.type === "sunburst") {
    const data = buildHierarchyData(table, config.xIndex, config.yIndex)
    if (data.length === 0) return empty("No hay jerarquía para las columnas elegidas.")

    return chart(
      buildHierarchyOption(config.type, data, theme),
      `${config.type === "treemap" ? "Treemap" : "Sunburst"} de ${xName} y ${yName}`,
      seriesToTsv(data),
    )
  }

  if (config.type === "gauge") {
    const data = buildGaugeData(table, config.yIndex, config.aggregation)
    if (data === null) return empty("El gauge necesita valores numéricos.")

    return chart(buildGaugeOption(data, theme), data.label, seriesToTsv(data))
  }

  if (config.type === "candlestick") {
    const data = buildCandlestickData(table, config.xIndex, config.yIndex)
    if (data === null) return empty("No hay valores numéricos para las velas.")

    return chart(
      buildCandlestickOption(data, theme),
      `Velas de ${yName} por ${xName}`,
      seriesToTsv(data),
    )
  }

  if (config.type === "parallel") {
    const data = buildParallelData(table)
    if (data === null) return empty("Las paralelas necesitan al menos 2 columnas numéricas.")

    return chart(buildParallelOption(data, theme), "Coordenadas paralelas", seriesToTsv(data))
  }

  if (config.type === "themeriver") {
    const data = buildThemeRiverData(table, config.xIndex)
    if (data === null)
      return empty("El río temático necesita una columna temporal y otra numérica.")

    return chart(buildThemeRiverOption(data, theme), `Río temático por ${xName}`, seriesToTsv(data))
  }

  if (config.type === "geo") {
    const data = buildGeoData(table, config.xIndex, config.yIndex)
    if (data === null) return empty("El mapa necesita coordenadas válidas (longitud y latitud).")

    return chart(buildGeoOption(data, theme), "Mapa mundial", seriesToTsv(data))
  }

  if (config.type === "scatter3d") {
    const data = buildScatter3DData(table, config.xIndex, config.yIndex, config.zIndex)
    if (data === null) return empty("La dispersión 3D necesita tres columnas numéricas.")

    return chart(
      buildScatter3DOption(data, theme, [xName, yName, zName]),
      `Dispersión 3D de ${xName}, ${yName} y ${zName}`,
      seriesToTsv(data),
      true,
    )
  }

  if (config.type === "bar3d") {
    const data = buildBar3DData(
      table,
      config.xIndex,
      config.yIndex,
      config.zIndex,
      config.aggregation,
    )
    if (data === null) return empty("No hay datos para las barras 3D.")

    return chart(
      buildBar3DOption(data, theme, [xName, yName, zName]),
      `Barras 3D de ${zName} por ${xName} y ${yName}`,
      seriesToTsv(data),
      true,
    )
  }

  if (config.type === "surface") {
    const data = buildSurfaceData(table, config.xIndex, config.yIndex, config.zIndex)
    if (data === null) return empty("La superficie necesita tres columnas numéricas.")

    return chart(
      buildSurfaceOption(data, theme, [xName, yName, zName]),
      `Superficie de ${zName} sobre ${xName} y ${yName}`,
      seriesToTsv(data),
      true,
    )
  }

  const type =
    BASE_TYPES[config.type] ??
    (config.type === "funnel" || config.type === "polar" ? "bar" : config.type)
  const series = buildChart(table, { ...config, type })
  if (series === null) return empty("No hay datos compatibles con este gráfico.")
  if (series.kind === "kpi") return { kind: "kpi", label: series.label, value: series.value }

  if (config.type === "funnel") {
    if (series.kind !== "category") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      buildFunnelOption(series, theme),
      `Embudo de ${yName} por ${xName}`,
      seriesToTsv(series),
    )
  }
  if (config.type === "polar") {
    if (series.kind !== "category") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      buildPolarOption(series, theme),
      `Polar de ${yName} por ${xName}`,
      seriesToTsv(series),
    )
  }

  if (config.type === "pie" || config.type === "rose") {
    if (series.kind !== "category") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      buildPieOption(series, theme, config.type === "rose"),
      `${config.type === "rose" ? "Rosa" : "Tarta"} de ${yName} por ${xName}`,
      seriesToTsv(series),
    )
  }

  if (config.type === "hbar") {
    if (series.kind !== "category") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      buildHorizontalBarOption(series, theme),
      `Barras horizontales de ${yName} por ${xName}`,
      seriesToTsv(series),
    )
  }

  if (config.type === "stepLine" || config.type === "smoothLine") {
    if (series.kind !== "category") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      buildLineVariantOption(series, theme, config.type === "stepLine" ? "step" : "smooth"),
      `${config.type === "stepLine" ? "Línea escalonada" : "Línea suave"} de ${yName} por ${xName}`,
      seriesToTsv(series),
    )
  }

  if (config.type === "polarLine") {
    if (series.kind !== "category") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      buildPolarLineOption(series, theme),
      `Polar de línea de ${yName} por ${xName}`,
      seriesToTsv(series),
    )
  }

  if (config.type === "polarScatter" || config.type === "effectScatter") {
    if (series.kind !== "scatter") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      config.type === "polarScatter"
        ? buildPolarScatterOption(series, theme)
        : buildEffectScatterOption(series, theme),
      `${config.type === "polarScatter" ? "Polar de dispersión" : "Dispersión con efecto"} de ${xName} y ${yName}`,
      seriesToTsv(series),
    )
  }

  if (config.type === "tree") {
    const data = buildHierarchyData(table, config.xIndex, config.yIndex)
    if (data.length === 0) return empty("No hay jerarquía para las columnas elegidas.")

    return chart(buildTreeOption(data, theme), `Árbol de ${xName} y ${yName}`, seriesToTsv(data))
  }

  if (config.type === "graph") {
    const data = buildSankeyData(table, config.xIndex, config.yIndex)
    if (data === null) return empty("No hay relaciones entre las columnas elegidas.")

    return chart(buildGraphOption(data, theme), `Red de ${xName} y ${yName}`, seriesToTsv(data))
  }

  if (config.type === "lollipop" || config.type === "waterfall") {
    if (series.kind !== "category") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      config.type === "lollipop"
        ? buildLollipopOption(series, theme)
        : buildWaterfallOption(series, theme),
      `${config.type === "lollipop" ? "Lollipop" : "Cascada"} de ${yName} por ${xName}`,
      seriesToTsv(series),
    )
  }

  if (config.type === "stackedBar" || config.type === "stackedArea") {
    const data = buildStackedData(table, config.xIndex, config.yIndex)
    if (data === null) return empty("No hay datos para apilar.")

    return chart(
      buildStackedOption(data, theme, config.type === "stackedArea"),
      `${config.type === "stackedArea" ? "Área apilada" : "Barras apiladas"} de ${yName} por ${xName}`,
      seriesToTsv(data),
    )
  }

  if (config.type === "scatterGL") {
    if (series.kind !== "scatter") return empty("No hay datos compatibles con este gráfico.")

    return chart(
      buildScatterGLOption(series, theme),
      `Dispersión WebGL de ${xName} y ${yName}`,
      seriesToTsv(series),
      true,
    )
  }

  if (config.type === "ringGauge") {
    const data = buildGaugeData(table, config.yIndex, config.aggregation)
    if (data === null) return empty("El gauge necesita valores numéricos.")

    return chart(buildRingGaugeOption(data, theme), data.label, seriesToTsv(data))
  }

  const option = buildChartOption(series, config.type, theme)
  if (option === null) return empty("No hay datos compatibles con este gráfico.")

  const zoomed =
    CARTESIAN.includes(config.type) && (series.kind === "category" || series.kind === "histogram")
      ? withDataZoom(option, series.labels.length)
      : option

  return chart(zoomed, `${config.type} de ${yName} por ${xName}`, seriesToTsv(series))
}
