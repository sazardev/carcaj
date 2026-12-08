import type { Bar3DData, Scatter3DData, SurfaceData } from "./chart-3d-data"
import type {
  CandlestickData,
  GaugeData,
  HierarchyNode,
  ParallelData,
  RadarData,
  SankeyData,
  StackedData,
  ThemeRiverData,
} from "./chart-advanced-data"
import type { ChartSeries } from "./chart-data"
import type { GeoData } from "./chart-geo"
import type { BoxData, HeatmapData } from "./chart-statistics"

export type ExportableSeries =
  | ChartSeries
  | BoxData
  | HeatmapData
  | RadarData
  | SankeyData
  | GaugeData
  | CandlestickData
  | ParallelData
  | StackedData
  | ThemeRiverData
  | GeoData
  | Scatter3DData
  | Bar3DData
  | SurfaceData
  | readonly HierarchyNode[]

function hierarchyRows(nodes: readonly HierarchyNode[], depth = 0): string[] {
  return nodes.flatMap((node) => [
    `${depth}\t${node.name}\t${node.value ?? ""}`,
    ...(node.children === undefined ? [] : hierarchyRows(node.children, depth + 1)),
  ])
}

/** Tab-separated text of the chart data, ready to copy or export. */
export function seriesToTsv(series: ExportableSeries): string {
  if (!("kind" in series)) {
    return ["nivel\tnombre\tvalor", ...hierarchyRows(series)].join("\n")
  }

  switch (series.kind) {
    case "category":
      return [
        "categoria\tvalor",
        ...series.labels.map((label, index) => `${label}\t${series.values[index] ?? 0}`),
      ].join("\n")
    case "scatter":
      return ["x\ty", ...series.points.map(([x, y]) => `${x}\t${y}`)].join("\n")
    case "histogram":
      return [
        "intervalo\tconteo",
        ...series.labels.map((label, index) => `${label}\t${series.values[index] ?? 0}`),
      ].join("\n")
    case "kpi":
      return `${series.label}\t${series.value}`
    case "box":
      return [
        "grupo\tmin\tp25\tmediana\tp75\tmax",
        ...series.boxes.map((box, index) => `${series.labels[index] ?? ""}\t${box.join("\t")}`),
      ].join("\n")
    case "heatmap":
      return [
        "x\ty\tconteo",
        ...series.values.map(
          ([x, y, value]) => `${series.xLabels[x] ?? x}\t${series.yLabels[y] ?? y}\t${value}`,
        ),
      ].join("\n")
    case "radar":
      return [
        ["fila", ...series.indicators.map((indicator) => indicator.name)].join("\t"),
        ...series.series.map((row) => [row.name, ...row.values].join("\t")),
      ].join("\n")
    case "sankey":
      return [
        "origen\tdestino\tvalor",
        ...series.links.map((link) => `${link.source}\t${link.target}\t${link.value}`),
      ].join("\n")
    case "stacked":
      return [
        ["categoria", ...series.series.map((entry) => entry.name)].join("\t"),
        ...series.labels.map(
          (label, index) =>
            `${label}\t${series.series.map((entry) => entry.values[index] ?? 0).join("\t")}`,
        ),
      ].join("\n")
    case "gauge":
      return `medida\tvalor\tmin\tmax\n${series.label}\t${series.value}\t${series.min}\t${series.max}`
    case "candlestick":
      return [
        "categoria\tapertura\tcierre\tmin\tmax",
        ...series.labels.map(
          (label, index) => `${label}\t${(series.values[index] ?? []).join("\t")}`,
        ),
      ].join("\n")
    case "parallel":
      return [
        series.dimensions.map((dimension) => dimension.name).join("\t"),
        ...series.rows.map((row) => row.join("\t")),
      ].join("\n")
    case "themeriver":
      return [
        "tiempo\tserie\tvalor",
        ...series.points.map(([time, value, name]) => `${time}\t${name}\t${value}`),
      ].join("\n")
    case "geo":
      return ["longitud\tlatitud", ...series.points.map(([lon, lat]) => `${lon}\t${lat}`)].join(
        "\n",
      )
    case "scatter3d":
      return ["x\ty\tz", ...series.points.map((point) => point.join("\t"))].join("\n")
    case "bar3d":
      return [
        "x\ty\tvalor",
        ...series.values.map(
          ([x, y, value]) => `${series.xLabels[x] ?? x}\t${series.yLabels[y] ?? y}\t${value}`,
        ),
      ].join("\n")
    case "surface":
      return ["x\ty\tz", ...series.points.map((point) => point.join("\t"))].join("\n")
  }
}

/** Saves a data URL (PNG/JPEG) through a temporary link. */
export function downloadDataUrl(dataUrl: string, name: string): void {
  const link = document.createElement("a")
  link.href = dataUrl
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
}
