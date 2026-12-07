import type { EChartsOption } from "echarts"

import type { Bar3DData, Scatter3DData, SurfaceData } from "./chart-3d-data"
import { baseOption, type ChartTheme, MONO, withAlpha } from "./chart-options"

function axis(theme: ChartTheme, name: string) {
  return {
    name,
    type: "value",
    nameTextStyle: { color: theme.text, fontFamily: MONO, fontSize: 10 },
    axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9 },
    axisLine: { lineStyle: { color: theme.grid } },
    splitLine: { lineStyle: { color: theme.grid } },
  }
}

function grid3d(theme: ChartTheme) {
  return {
    boxWidth: 100,
    boxDepth: 80,
    boxHeight: 60,
    left: 0,
    right: 0,
    top: 8,
    bottom: 0,
    axisLine: { lineStyle: { color: theme.grid } },
    splitLine: { lineStyle: { color: theme.grid } },
    axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9 },
    axisPointer: { lineStyle: { color: theme.grid } },
  }
}

/**
 * Assembles an ECharts GL option.
 *
 * `echarts-gl` ships no TypeScript types, so the 3D parts are plain objects
 * merged over the typed base option.
 */
function glOption(theme: ChartTheme, parts: Record<string, unknown>): EChartsOption {
  return { ...baseOption(theme), ...parts } as unknown as EChartsOption
}

/** 3D scatter of numeric x/y/z triples. */
export function buildScatter3DOption(
  data: Scatter3DData,
  theme: ChartTheme,
  names: readonly [string, string, string],
): EChartsOption {
  return glOption(theme, {
    tooltip: {},
    xAxis3D: axis(theme, names[0]),
    yAxis3D: axis(theme, names[1]),
    zAxis3D: axis(theme, names[2]),
    grid3D: grid3d(theme),
    series: [
      {
        type: "scatter3D",
        data: data.points.map((point) => [...point]),
        symbolSize: 6,
        itemStyle: { color: withAlpha(theme.accent, 0.8) },
        emphasis: { itemStyle: { color: theme.text } },
      },
    ],
  })
}

/** 3D bars over a categorical x/y grid. */
export function buildBar3DOption(
  data: Bar3DData,
  theme: ChartTheme,
  names: readonly [string, string, string],
): EChartsOption {
  const label = {
    axisLabel: { color: theme.muted, fontFamily: MONO, fontSize: 9 },
    axisLine: { lineStyle: { color: theme.grid } },
  }

  return glOption(theme, {
    tooltip: {},
    xAxis3D: { name: names[0], type: "category", data: [...data.xLabels], ...label },
    yAxis3D: { name: names[1], type: "category", data: [...data.yLabels], ...label },
    zAxis3D: axis(theme, names[2]),
    grid3D: grid3d(theme),
    series: [
      {
        type: "bar3D",
        data: data.values.map((value) => [...value]),
        shading: "lambert",
        itemStyle: { color: theme.accent },
        emphasis: { itemStyle: { color: theme.text } },
      },
    ],
  })
}

/** Binned surface of numeric x/y with the average z as height. */
export function buildSurfaceOption(
  data: SurfaceData,
  theme: ChartTheme,
  names: readonly [string, string, string],
): EChartsOption {
  return glOption(theme, {
    tooltip: {},
    xAxis3D: axis(theme, names[0]),
    yAxis3D: axis(theme, names[1]),
    zAxis3D: axis(theme, names[2]),
    grid3D: { ...grid3d(theme), viewControl: { distance: 200 } },
    series: [
      {
        type: "surface",
        data: data.points.map((point) => [...point]),
        shading: "color",
        itemStyle: { color: withAlpha(theme.accent, 0.85) },
        wireframe: { show: false },
      },
    ],
  })
}
