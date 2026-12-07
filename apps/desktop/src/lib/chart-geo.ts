import type { EChartsOption } from "echarts"
import { getMap, registerMap } from "echarts/core"

import world from "../assets/world.geo.json"
import type { QueryTable } from "./arrow"
import { cellNumber, NULL_CELL } from "./chart-data"
import { baseOption, type ChartTheme, tooltip } from "./chart-options"

const WORLD_MAP = "world"

function ensureWorldMap(): void {
  if (getMap(WORLD_MAP) !== undefined) return
  registerMap(WORLD_MAP, world as unknown as Parameters<typeof registerMap>[1])
}

export type GeoData = {
  readonly kind: "geo"
  /** [longitude, latitude] per row. */
  readonly points: readonly (readonly [number, number])[]
}

/** Valid longitude/latitude pairs from two numeric columns. */
export function buildGeoData(
  table: QueryTable,
  lonIndex: number,
  latIndex: number,
): GeoData | null {
  const points: [number, number][] = []

  for (const row of table.rows) {
    const lon = cellNumber(row[lonIndex] ?? NULL_CELL)
    const lat = cellNumber(row[latIndex] ?? NULL_CELL)
    if (lon !== null && lat !== null && Math.abs(lon) <= 180 && Math.abs(lat) <= 90) {
      points.push([lon, lat])
    }
  }

  return points.length === 0 ? null : { kind: "geo", points }
}

/** World map with the coordinate pairs as points. */
export function buildGeoOption(data: GeoData, theme: ChartTheme): EChartsOption {
  ensureWorldMap()

  return {
    ...baseOption(theme),
    tooltip: tooltip(theme, "item"),
    geo: {
      map: WORLD_MAP,
      roam: true,
      label: { show: false },
      itemStyle: { areaColor: theme.soft, borderColor: theme.grid, borderWidth: 0.5 },
      emphasis: { itemStyle: { areaColor: theme.grid }, label: { show: false } },
    },
    series: [
      {
        type: "scatter",
        coordinateSystem: "geo",
        data: data.points.map(([lon, lat]) => [lon, lat]),
        symbolSize: 5,
        itemStyle: { color: theme.accent },
        emphasis: { itemStyle: { color: theme.text } },
      },
    ],
  }
}
