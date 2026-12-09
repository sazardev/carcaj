//! Extra chart options: lollipop, waterfall, WebGL scatter and ring gauge.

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

/** Common shape of labeled series (category and histogram). */
