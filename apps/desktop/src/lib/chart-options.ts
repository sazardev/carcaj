import type { EChartsOption } from "echarts"
import type { ChartSeries, ChartType } from "./chart-data"
import type { BoxData, HeatmapData } from "./chart-statistics"

export const MONO = "Geist Mono Variable"

export type ChartTheme = {
  readonly text: string
  readonly muted: string
  readonly grid: string
  readonly surface: string
  readonly soft: string
  readonly accent: string
  readonly palette: readonly string[]
}

function parseHex(color: string): [number, number, number] | null {
  const value = color.trim()

  if (/^#[0-9a-f]{6}$/i.test(value)) {
    const hex = value.slice(1)

    return [
      Number.parseInt(hex.slice(0, 2), 16),
      Number.parseInt(hex.slice(2, 4), 16),
      Number.parseInt(hex.slice(4, 6), 16),
    ]
  }

  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const hex = value.slice(1)
    const expand = (part: string) => Number.parseInt(`${part}${part}`, 16)

    return [expand(hex.slice(0, 1)), expand(hex.slice(1, 2)), expand(hex.slice(2, 3))]
  }

  return null
}

function mix(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  amount: number,
): string {
  const channel = (start: number, end: number) => Math.round(start + (end - start) * amount)

  return `rgb(${channel(from[0], to[0])}, ${channel(from[1], to[1])}, ${channel(from[2], to[2])})`
}

export function withAlpha(color: string, alpha: number): string {
  const rgb = parseHex(color)

  return rgb === null ? color : `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`
}

function monochromePalette(accent: string, text: string): string[] {
  const from = parseHex(accent)
  const to = parseHex(text)

  if (from === null || to === null) return [accent]

  return Array.from({ length: 14 }, (_, index) => mix(from, to, Math.min(0.72, index * 0.06)))
}

/** Reads the active theme's CSS variables so charts follow the app theme. */
export function readChartTheme(): ChartTheme {
  const style = getComputedStyle(document.documentElement)
  const read = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  const accent = read("--accent", "#c9a97a")
  const surface = read("--bg", "#191919")
  const text = read("--text", "#e8e6e3")

  return {
    text,
    muted: read("--text-soft", "#a3a19c"),
    grid: read("--bg-hover", "#2a2a2a"),
    surface,
    soft: read("--bg-soft", "#202020"),
    accent,
    palette: monochromePalette(accent, text),
  }
}

export function baseOption(theme: ChartTheme): EChartsOption {
  return {
    backgroundColor: "transparent",
    color: [...theme.palette],
    animationDuration: 180,
    textStyle: { color: theme.text, fontFamily: "Geist Variable" },
  }
}

export function tooltip(theme: ChartTheme, trigger: "axis" | "item") {
  return {
    trigger,
    backgroundColor: theme.soft,
    borderWidth: 0,
    padding: 8,
    textStyle: { color: theme.text, fontFamily: MONO, fontSize: 11 },
  } as const
}

export function categoryAxis(theme: ChartTheme, labels: readonly string[]) {
  return {
    type: "category" as const,
    data: [...labels],
    axisLabel: {
      color: theme.muted,
      fontFamily: MONO,
      fontSize: 10,
      hideOverlap: true,
    },
    axisLine: { lineStyle: { color: theme.grid } },
    axisTick: { show: false },
  }
}

export function valueAxis(theme: ChartTheme) {
  return {
    type: "value" as const,
    axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 10 },
    splitLine: { lineStyle: { color: theme.grid, type: "dashed" as const } },
    axisLine: { show: false },
    axisTick: { show: false },
  }
}

const GRID = { left: 4, right: 10, top: 18, bottom: 6, containLabel: true }

/** Builds the ECharts option for a chart series. KPI cards are rendered by React. */
export function buildChartOption(
  series: ChartSeries,
  type: ChartType,
  theme: ChartTheme,
): EChartsOption | null {
  if (series.kind === "kpi") return null

  if (series.kind === "histogram") {
    return {
      ...baseOption(theme),
      tooltip: tooltip(theme, "axis"),
      grid: GRID,
      xAxis: categoryAxis(theme, series.labels),
      yAxis: valueAxis(theme),
      series: [
        {
          type: "bar",
          data: [...series.values],
          itemStyle: { color: theme.accent, borderRadius: [2, 2, 0, 0] },
        },
      ],
    }
  }

  if (series.kind === "scatter") {
    return {
      ...baseOption(theme),
      tooltip: tooltip(theme, "item"),
      grid: GRID,
      xAxis: valueAxis(theme),
      yAxis: valueAxis(theme),
      series: [
        {
          type: "scatter",
          data: series.points.map(([x, y]) => [x, y]),
          symbolSize: 6,
          itemStyle: { color: withAlpha(theme.accent, 0.75) },
        },
      ],
    }
  }

  if (type === "donut") {
    return {
      ...baseOption(theme),
      tooltip: tooltip(theme, "item"),
      legend: {
        bottom: 0,
        icon: "circle",
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: theme.muted, fontFamily: MONO, fontSize: 10 },
      },
      series: [
        {
          type: "pie",
          radius: ["48%", "72%"],
          center: ["50%", "44%"],
          label: { show: false },
          itemStyle: { borderWidth: 2, borderColor: theme.surface },
          data: series.labels.map((label, index) => ({
            name: label,
            value: series.values[index] ?? 0,
          })),
        },
      ],
    }
  }

  if (type === "line" || type === "area") {
    return {
      ...baseOption(theme),
      tooltip: tooltip(theme, "axis"),
      grid: GRID,
      xAxis: categoryAxis(theme, series.labels),
      yAxis: valueAxis(theme),
      series: [
        {
          type: "line",
          data: [...series.values],
          symbol: "none",
          lineStyle: { color: theme.accent, width: 1.5 },
          itemStyle: { color: theme.accent },
          ...(type === "area" ? { areaStyle: { color: withAlpha(theme.accent, 0.14) } } : {}),
        },
      ],
    }
  }

  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "axis"),
    grid: GRID,
    xAxis: categoryAxis(theme, series.labels),
    yAxis: valueAxis(theme),
    series: [
      {
        type: "bar",
        data: [...series.values],
        barMaxWidth: 36,
        itemStyle: { color: theme.accent, borderRadius: [3, 3, 0, 0] },
      },
    ],
  }
}

/** Box plot of a numeric column grouped by category. */
export function buildBoxOption(data: BoxData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "axis"),
    grid: GRID,
    xAxis: categoryAxis(theme, data.labels),
    yAxis: valueAxis(theme),
    series: [
      {
        type: "boxplot",
        data: data.boxes.map((box) => [...box]),
        itemStyle: {
          color: withAlpha(theme.accent, 0.18),
          borderColor: theme.accent,
        },
      },
    ],
  }
}

/** Cross-tabulated counts as a heatmap. */
export function buildHeatmapOption(data: HeatmapData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    grid: GRID,
    xAxis: categoryAxis(theme, data.xLabels),
    yAxis: categoryAxis(theme, data.yLabels),
    visualMap: {
      min: 0,
      max: data.max,
      show: false,
      inRange: { color: [withAlpha(theme.accent, 0.08), theme.accent] },
    },
    series: [
      {
        type: "heatmap",
        data: data.values.map(([x, y, value]) => [x, y, value]),
        itemStyle: { borderWidth: 2, borderColor: theme.surface },
      },
    ],
  }
}
