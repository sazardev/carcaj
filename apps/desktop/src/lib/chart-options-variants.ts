//! Extra ECharts option builders that reuse the basic series.

import type { EChartsOption } from "echarts"

import type { CategorySeries, ScatterSeries } from "./chart-data"
import {
  baseOption,
  type ChartTheme,
  categoryAxis,
  MONO,
  tooltip,
  valueAxis,
  withAlpha,
} from "./chart-options"

const GRID = { left: 4, right: 10, top: 18, bottom: 6, containLabel: true }

function legend(theme: ChartTheme) {
  return {
    bottom: 0,
    icon: "circle",
    itemWidth: 8,
    itemHeight: 8,
    textStyle: { color: theme.muted, fontFamily: MONO, fontSize: 10 },
  }
}

function polar(theme: ChartTheme) {
  return {
    polar: { radius: ["18%", "74%"] },
    angleAxis: {
      axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9, hideOverlap: true },
      axisLine: { lineStyle: { color: theme.grid } },
    },
    radiusAxis: {
      axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9 },
      splitLine: { lineStyle: { color: theme.grid } },
    },
  }
}

/** Solid or rose (Nightingale) pie. */
export function buildPieOption(
  series: CategorySeries,
  theme: ChartTheme,
  rose: boolean,
): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    legend: legend(theme),
    series: [
      {
        type: "pie",
        radius: rose ? "72%" : "64%",
        center: ["50%", "44%"],
        ...(rose ? { roseType: "radius" as const } : {}),
        label: { color: theme.text, fontFamily: MONO, fontSize: 9 },
        itemStyle: { borderWidth: 2, borderColor: theme.surface },
        data: series.labels.map((label, index) => ({
          name: label,
          value: series.values[index] ?? 0,
        })),
      },
    ],
  }
}

/** Horizontal bars: the category axis moves to Y. */
export function buildHorizontalBarOption(series: CategorySeries, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "axis"),
    grid: GRID,
    xAxis: valueAxis(theme),
    yAxis: categoryAxis(theme, series.labels),
    series: [
      {
        type: "bar",
        data: [...series.values],
        barMaxWidth: 22,
        itemStyle: { color: theme.accent, borderRadius: [0, 3, 3, 0] },
      },
    ],
  }
}

/** Line with step interpolation or smoothing. */
export function buildLineVariantOption(
  series: CategorySeries,
  theme: ChartTheme,
  mode: "step" | "smooth",
): EChartsOption {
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
        ...(mode === "step" ? { step: "middle" as const } : { smooth: true }),
      },
    ],
  }
}

/** Scatter with the animated ripple effect.
 *
 * Pure function: it does not mutate the input series.
 */
export function buildEffectScatterOption(series: ScatterSeries, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    grid: GRID,
    xAxis: valueAxis(theme),
    yAxis: valueAxis(theme),
    series: [
      {
        type: "effectScatter",
        data: series.points.map(([x, y]) => [x, y]),
        symbolSize: 8,
        rippleEffect: { brushType: "stroke", scale: 3 },
        itemStyle: { color: theme.accent },
      },
    ],
  }
}

/** Line around the polar angle axis. */
export function buildPolarLineOption(series: CategorySeries, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    ...polar(theme),
    angleAxis: {
      type: "category",
      data: [...series.labels],
      axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9, hideOverlap: true },
      axisLine: { lineStyle: { color: theme.grid } },
    },
    series: [
      {
        type: "line",
        coordinateSystem: "polar",
        data: [...series.values],
        smooth: true,
        lineStyle: { color: theme.accent, width: 1.5 },
        itemStyle: { color: theme.accent },
      },
    ],
  }
}

/** Scatter in polar coordinates: angle = x, radius = y. */
export function buildPolarScatterOption(series: ScatterSeries, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    ...polar(theme),
    angleAxis: { type: "value", axisLine: { lineStyle: { color: theme.grid } } },
    series: [
      {
        type: "scatter",
        coordinateSystem: "polar",
        data: series.points.map(([x, y]) => [x, y]),
        symbolSize: 5,
        itemStyle: { color: withAlpha(theme.accent, 0.75) },
      },
    ],
  }
}

/** Bars with a dot on top. */
export type LabeledValues = {
  readonly labels: readonly string[]
  readonly values: readonly number[]
}

/** Cheap visual variants that reuse a labeled series. */
export function buildBasicVariantOption(
  series: LabeledValues,
  theme: ChartTheme,
  variant:
    | "sparkline"
    | "semiDonut"
    | "polarArea"
    | "smoothArea"
    | "histogramLine"
    | "horizontalHistogram"
    | "polarHistogram",
): EChartsOption {
  const data = [...series.values]
  const labels = [...series.labels]

  switch (variant) {
    case "sparkline":
      return {
        ...baseOption(theme),
        grid: GRID,
        xAxis: categoryAxis(theme, labels),
        yAxis: valueAxis(theme),
        series: [
          {
            type: "line",
            data,
            symbol: "none",
            smooth: true,
            lineStyle: { color: theme.accent, width: 1.5 },
            areaStyle: { color: withAlpha(theme.accent, 0.2) },
          },
        ],
      }
    case "smoothArea":
      return {
        ...baseOption(theme),
        tooltip: tooltip(theme, "axis"),
        grid: GRID,
        xAxis: categoryAxis(theme, labels),
        yAxis: valueAxis(theme),
        series: [
          {
            type: "line",
            data,
            symbol: "none",
            smooth: true,
            lineStyle: { color: theme.accent, width: 1.5 },
            itemStyle: { color: theme.accent },
            areaStyle: { color: withAlpha(theme.accent, 0.14) },
          },
        ],
      }
    case "semiDonut":
      return {
        ...baseOption(theme),
        tooltip: tooltip(theme, "item"),
        legend: legend(theme),
        series: [
          {
            type: "pie",
            radius: ["48%", "72%"],
            center: ["50%", "58%"],
            startAngle: 180,
            endAngle: 0,
            label: { show: false },
            itemStyle: { borderWidth: 2, borderColor: theme.surface },
            data: labels.map((label, index) => ({ name: label, value: data[index] ?? 0 })),
          },
        ],
      }
    case "polarArea":
      return {
        ...baseOption(theme),
        tooltip: tooltip(theme, "item"),
        ...polar(theme),
        angleAxis: {
          type: "category",
          data: labels,
          axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9, hideOverlap: true },
          axisLine: { lineStyle: { color: theme.grid } },
        },
        series: [
          {
            type: "line",
            coordinateSystem: "polar",
            data,
            smooth: true,
            lineStyle: { color: theme.accent },
            itemStyle: { color: theme.accent },
            areaStyle: { color: withAlpha(theme.accent, 0.2) },
          },
        ],
      }
    case "histogramLine":
      return {
        ...baseOption(theme),
        tooltip: tooltip(theme, "axis"),
        grid: GRID,
        xAxis: categoryAxis(theme, labels),
        yAxis: valueAxis(theme),
        series: [
          {
            type: "line",
            data,
            smooth: true,
            symbol: "none",
            lineStyle: { color: theme.accent, width: 1.5 },
            areaStyle: { color: withAlpha(theme.accent, 0.12) },
          },
        ],
      }
    case "horizontalHistogram":
      return {
        ...baseOption(theme),
        tooltip: tooltip(theme, "axis"),
        grid: GRID,
        xAxis: valueAxis(theme),
        yAxis: categoryAxis(theme, labels),
        series: [
          {
            type: "bar",
            data,
            barMaxWidth: 20,
            itemStyle: { color: theme.accent, borderRadius: [0, 2, 2, 0] },
          },
        ],
      }
    case "polarHistogram":
      return {
        ...baseOption(theme),
        tooltip: tooltip(theme, "item"),
        ...polar(theme),
        angleAxis: {
          type: "category",
          data: labels,
          axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9, hideOverlap: true },
          axisLine: { lineStyle: { color: theme.grid } },
        },
        series: [
          { type: "bar", coordinateSystem: "polar", data, itemStyle: { color: theme.accent } },
        ],
      }
  }
}

/** Scatter with the symbol sized by the y value. */
export function buildBubbleOption(series: ScatterSeries, theme: ChartTheme): EChartsOption {
  const max = series.points.reduce((top, [, y]) => Math.max(top, Math.abs(y)), 1)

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
        symbolSize: (value: number | number[]) => {
          const y = Array.isArray(value) ? (value[1] ?? 0) : value
          return 6 + (Math.abs(y) / max) * 22
        },
        itemStyle: {
          color: withAlpha(theme.accent, 0.45),
          borderColor: theme.accent,
          borderWidth: 1,
        },
      },
    ],
  }
}
