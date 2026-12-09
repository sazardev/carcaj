import type { ChartMeta } from "./chart-catalog-meta"

/** 3D charts. */
export const THREE_ENTRIES: readonly ChartMeta[] = [
  {
    type: "scatter3d",
    label: "Dispersión 3D",
    group: "three",
    x: "numeric",
    y: "numeric",
    z: "numeric",
    aggregation: false,
  },
  {
    type: "bar3d",
    label: "Barras 3D",
    group: "three",
    x: "any",
    y: "any",
    z: "any",
    aggregation: true,
  },
  {
    type: "surface",
    label: "Superficie 3D",
    group: "three",
    x: "numeric",
    y: "numeric",
    z: "numeric",
    aggregation: false,
  },
]
