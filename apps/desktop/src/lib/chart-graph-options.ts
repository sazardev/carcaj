//! Tree and network chart options.

import type { EChartsOption } from "echarts"

import type { HierarchyNode, RadarData, SankeyData, StackedData } from "./chart-advanced-data"
import { buildRadarOption } from "./chart-advanced-options"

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

import {
  baseOption,
  type ChartTheme,
  categoryAxis,
  MONO,
  tooltip,
  valueAxis,
} from "./chart-options"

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

/** Stacked bars, normalized to 100 % or rotated horizontally. */
export function buildStackedVariantOption(
  data: StackedData,
  theme: ChartTheme,
  variant: "stacked100Bar" | "stackedHorizontal",
): EChartsOption {
  const totals = data.labels.map(
    (_, index) => data.series.reduce((sum, entry) => sum + (entry.values[index] ?? 0), 0) || 1,
  )
  const normalized = variant === "stacked100Bar"
  const horizontal = variant === "stackedHorizontal"
  const values = (entry: StackedData["series"][number]) =>
    entry.values.map((value, index) =>
      normalized ? Math.round((value / (totals[index] ?? 1)) * 1000) / 10 : value,
    )

  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "axis"),
    legend: legend(theme),
    grid: GRID,
    xAxis: horizontal ? valueAxis(theme) : categoryAxis(theme, data.labels),
    yAxis: horizontal ? categoryAxis(theme, data.labels) : valueAxis(theme),
    series: data.series.map((entry) => ({
      type: "bar",
      name: entry.name,
      stack: "total",
      data: values(entry),
      barMaxWidth: horizontal ? 16 : 28,
    })),
  }
}

/** Radar with translucent areas. */
export function buildRadarFilledOption(data: RadarData, theme: ChartTheme): EChartsOption {
  return {
    ...buildRadarOption(data, theme),
    series: [
      {
        type: "radar",
        symbolSize: 3,
        lineStyle: { width: 1 },
        areaStyle: { opacity: 0.15 },
        data: data.series.map((entry) => ({ name: entry.name, value: [...entry.values] })),
      },
    ],
  }
}
