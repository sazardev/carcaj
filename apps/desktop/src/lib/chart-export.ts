import type { ChartSeries } from "./chart-data"
import type { BoxData, HeatmapData } from "./chart-statistics"

export type ExportableSeries = ChartSeries | BoxData | HeatmapData

/** Tab-separated text of the chart data, ready to copy or export. */
export function seriesToTsv(series: ExportableSeries): string {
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
