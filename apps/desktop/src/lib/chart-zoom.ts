import type { EChartsOption } from "echarts"

const ZOOM_THRESHOLD = 24

/**
 * Adds inside + slider zoom to long series so historical data stays navigable.
 *
 * Short series keep the original option: a zoom widget over ten points only
 * adds noise.
 */
export function withDataZoom(option: EChartsOption, points: number): EChartsOption {
  if (points <= ZOOM_THRESHOLD) return option
  const grid = Array.isArray(option.grid)
    ? option.grid.map((entry) => ({ ...entry, bottom: 30 }))
    : [{ ...(option.grid ?? {}), bottom: 30 }]

  return {
    ...option,
    grid,
    dataZoom: [
      { type: "inside", throttle: 50 },
      {
        type: "slider",
        height: 14,
        bottom: 0,
        borderColor: "transparent",
        fillerColor: "rgba(128, 128, 128, 0.18)",
        dataBackground: { lineStyle: { opacity: 0 }, areaStyle: { opacity: 0.1 } },
        textStyle: { fontSize: 9 },
      },
    ],
  }
}
