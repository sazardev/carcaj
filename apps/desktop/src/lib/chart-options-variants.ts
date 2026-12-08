//! Extra ECharts option builders that reuse the basic series.

import type { EChartsOption } from "echarts"

import type { GaugeData } from "./chart-advanced-data"
import { type CategorySeries, formatNumber, type ScatterSeries } from "./chart-data"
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
export function buildLollipopOption(series: CategorySeries, theme: ChartTheme): EChartsOption {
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
        barWidth: 2,
        itemStyle: { color: theme.grid },
        silent: true,
      },
      {
        type: "scatter",
        data: series.values.map((value, index) => [index, value]),
        symbolSize: 8,
        itemStyle: { color: theme.accent },
      },
    ],
  }
}

/** Running total as stacked bars: a transparent base plus the signed delta. */
export function buildWaterfallOption(series: CategorySeries, theme: ChartTheme): EChartsOption {
  const base: number[] = []
  const delta: number[] = []
  let running = 0

  for (const value of series.values) {
    base.push(value < 0 ? running + value : running)
    delta.push(Math.abs(value))
    running += value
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
        stack: "waterfall",
        data: base,
        itemStyle: { color: "transparent" },
        emphasis: { itemStyle: { color: "transparent" } },
        silent: true,
      },
      {
        type: "bar",
        stack: "waterfall",
        barMaxWidth: 36,
        data: delta.map((value, index) => ({
          value,
          itemStyle: {
            color: (series.values[index] ?? 0) < 0 ? withAlpha(theme.accent, 0.45) : theme.accent,
          },
        })),
      },
    ],
  }
}

/** WebGL scatter for very dense point clouds. */
export function buildScatterGLOption(series: ScatterSeries, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    grid: GRID,
    xAxis: valueAxis(theme),
    yAxis: valueAxis(theme),
    series: [
      {
        type: "scatterGL",
        data: series.points.map(([x, y]) => [x, y]),
        symbolSize: 4,
        itemStyle: { color: withAlpha(theme.accent, 0.7) },
      },
    ],
  } as unknown as EChartsOption
}

/** Ring gauge: a thick progress arc with rounded caps. */
export function buildRingGaugeOption(data: GaugeData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    series: [
      {
        type: "gauge",
        min: data.min,
        max: data.max,
        radius: "82%",
        startAngle: 90,
        endAngle: -270,
        progress: { show: true, width: 12, roundCap: true, itemStyle: { color: theme.accent } },
        axisLine: { lineStyle: { width: 12, color: [[1, theme.grid]] } },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        pointer: { show: false },
        anchor: { show: false },
        title: { offsetCenter: [0, "68%"], color: theme.muted, fontFamily: MONO, fontSize: 10 },
        detail: {
          offsetCenter: [0, 0],
          color: theme.text,
          fontFamily: MONO,
          fontSize: 20,
          formatter: (value: number) => formatNumber(value),
        },
        data: [{ value: data.value, name: data.label }],
      },
    ],
  }
}
