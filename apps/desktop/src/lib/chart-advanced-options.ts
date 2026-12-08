import type { EChartsOption } from "echarts"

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
import { type CategorySeries, formatNumber } from "./chart-data"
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

/** Radar polygons over numeric columns, one per row. */
export function buildRadarOption(data: RadarData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    legend: legend(theme),
    radar: {
      indicator: data.indicators.map((indicator) => ({ ...indicator })),
      axisName: { color: theme.muted, fontFamily: MONO, fontSize: 10 },
      axisLine: { lineStyle: { color: theme.grid } },
      splitLine: { lineStyle: { color: theme.grid } },
      splitArea: { show: false },
    },
    series: [
      {
        type: "radar",
        symbolSize: 3,
        lineStyle: { width: 1 },
        data: data.series.map((entry) => ({ name: entry.name, value: [...entry.values] })),
      },
    ],
  }
}

/** Flow diagram between two categorical columns. */
export function buildSankeyOption(data: SankeyData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    series: [
      {
        type: "sankey",
        data: data.nodes.map((node) => ({ ...node })),
        links: data.links.map((link) => ({ ...link })),
        emphasis: { focus: "adjacency" },
        label: { color: theme.text, fontFamily: MONO, fontSize: 10 },
        lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.35 },
        itemStyle: { borderWidth: 0 },
      },
    ],
  }
}

/** Treemap or sunburst of a two-level hierarchy. */
export function buildHierarchyOption(
  type: "treemap" | "sunburst",
  data: readonly HierarchyNode[],
  theme: ChartTheme,
): EChartsOption {
  const nodes = data.map((node) =>
    node.children === undefined
      ? { name: node.name, value: node.value ?? 0 }
      : {
          name: node.name,
          children: node.children.map((child) => ({ name: child.name, value: child.value ?? 0 })),
        },
  )

  if (type === "treemap") {
    return {
      ...baseOption(theme),
      tooltip: tooltip(theme, "item"),
      series: [
        {
          type: "treemap",
          roam: false,
          nodeClick: false,
          breadcrumb: { show: false },
          data: nodes,
          label: { color: theme.surface, fontFamily: MONO, fontSize: 10 },
          itemStyle: { borderColor: theme.surface, borderWidth: 1, gapWidth: 1 },
        },
      ],
    }
  }

  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    series: [
      {
        type: "sunburst",
        radius: ["15%", "92%"],
        data: nodes,
        label: { color: theme.surface, fontFamily: MONO, fontSize: 9 },
        itemStyle: { borderColor: theme.surface, borderWidth: 1 },
      },
    ],
  }
}

/** Funnel of the aggregated category series. */
export function buildFunnelOption(series: CategorySeries, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    legend: legend(theme),
    series: [
      {
        type: "funnel",
        left: "12%",
        right: "12%",
        top: 12,
        bottom: 24,
        sort: "none",
        label: { color: theme.text, fontFamily: MONO, fontSize: 10 },
        itemStyle: { borderColor: theme.surface, borderWidth: 1 },
        data: series.labels.map((label, index) => ({
          name: label,
          value: series.values[index] ?? 0,
        })),
      },
    ],
  }
}

/** Gauge of a single aggregated value inside the observed range. */
export function buildGaugeOption(data: GaugeData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    series: [
      {
        type: "gauge",
        min: data.min,
        max: data.max,
        radius: "88%",
        progress: { show: true, width: 8, itemStyle: { color: theme.accent } },
        axisLine: { lineStyle: { width: 8, color: [[1, theme.grid]] } },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9 },
        pointer: { width: 3, itemStyle: { color: theme.accent } },
        anchor: { show: true, size: 8, itemStyle: { color: theme.accent } },
        title: {
          offsetCenter: [0, "72%"],
          color: theme.muted,
          fontFamily: MONO,
          fontSize: 10,
        },
        detail: {
          offsetCenter: [0, "40%"],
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

/** OHLC candles per category. */
export function buildCandlestickOption(data: CandlestickData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "axis"),
    grid: GRID,
    xAxis: categoryAxis(theme, data.labels),
    yAxis: valueAxis(theme),
    series: [
      {
        type: "candlestick",
        data: data.values.map((value) => [...value]),
        itemStyle: {
          color: theme.accent,
          color0: withAlpha(theme.accent, 0.3),
          borderColor: theme.accent,
          borderColor0: withAlpha(theme.accent, 0.5),
        },
      },
    ],
  }
}

/** Parallel coordinates over every numeric column. */
export function buildParallelOption(data: ParallelData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    parallelAxis: data.dimensions.map((dimension, index) => ({
      dim: index,
      name: dimension.name,
      min: dimension.min,
      max: dimension.max,
      axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9 },
      nameTextStyle: { color: theme.text, fontFamily: MONO, fontSize: 10 },
      axisLine: { lineStyle: { color: theme.grid } },
    })),
    parallel: {
      left: 48,
      right: 48,
      top: 48,
      bottom: 24,
      axisExpandable: true,
      axisExpandWidth: 40,
    },
    series: [
      {
        type: "parallel",
        data: data.rows.map((row) => [...row]),
        lineStyle: { color: withAlpha(theme.accent, 0.3), width: 1 },
        emphasis: { lineStyle: { width: 2 } },
      },
    ],
  }
}

/** Polar bars: categories around the angle axis. */
export function buildPolarOption(series: CategorySeries, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    polar: { radius: ["18%", "74%"] },
    angleAxis: {
      type: "category",
      data: [...series.labels],
      axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9, hideOverlap: true },
      axisLine: { lineStyle: { color: theme.grid } },
    },
    radiusAxis: {
      axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9 },
      splitLine: { lineStyle: { color: theme.grid } },
    },
    series: [
      {
        type: "bar",
        coordinateSystem: "polar",
        data: [...series.values],
        itemStyle: { color: theme.accent },
      },
    ],
  }
}

/** Multivariate time river: one band per numeric column. */
export function buildThemeRiverOption(data: ThemeRiverData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "axis"),
    legend: legend(theme),
    singleAxis: {
      type: "category",
      top: 24,
      bottom: 36,
      axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9 },
      axisLine: { lineStyle: { color: theme.grid } },
    },
    series: [
      {
        type: "themeRiver",
        data: data.points.map((point) => [...point]),
        label: { show: false },
        itemStyle: { opacity: 0.72 },
        emphasis: { itemStyle: { shadowBlur: 12, shadowColor: "rgba(0, 0, 0, 0.35)" } },
      },
    ],
  }
}

/** Two-level hierarchy as a tree. */
export function buildTreeOption(data: readonly HierarchyNode[], theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    series: [
      {
        type: "tree",
        data: data.map((node) =>
          node.children === undefined
            ? { name: node.name }
            : {
                name: node.name,
                children: node.children.map((child) => ({
                  name: child.name,
                  value: child.value ?? 0,
                })),
              },
        ),
        top: 10,
        bottom: 10,
        left: 10,
        right: 10,
        symbolSize: 6,
        roam: false,
        label: { color: theme.text, fontFamily: MONO, fontSize: 10 },
        lineStyle: { color: theme.grid, width: 1 },
        itemStyle: { color: theme.accent, borderColor: theme.accent },
      },
    ],
  }
}

/** Flow graph with a force layout. */
export function buildGraphOption(data: SankeyData, theme: ChartTheme): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    series: [
      {
        type: "graph",
        layout: "force",
        roam: false,
        data: data.nodes.map((node) => ({ name: node.name })),
        links: data.links.map((link) => ({
          source: link.source,
          target: link.target,
          value: link.value,
        })),
        force: { repulsion: 120, edgeLength: 60 },
        label: { show: true, color: theme.text, fontFamily: MONO, fontSize: 9 },
        lineStyle: { color: theme.grid, curveness: 0.15 },
        itemStyle: { color: theme.accent },
        emphasis: { focus: "adjacency" },
      },
    ],
  }
}

/** Stacked bars or areas of x/y counts. */
export function buildStackedOption(
  data: StackedData,
  theme: ChartTheme,
  area: boolean,
): EChartsOption {
  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "axis"),
    legend: legend(theme),
    grid: GRID,
    xAxis: categoryAxis(theme, data.labels),
    yAxis: valueAxis(theme),
    series: data.series.map((entry) => ({
      type: area ? "line" : "bar",
      name: entry.name,
      stack: "total",
      data: [...entry.values],
      ...(area ? { areaStyle: { opacity: 0.7 }, symbol: "none" } : { barMaxWidth: 28 }),
    })),
  }
}
