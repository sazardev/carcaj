import type { EChartsOption } from "echarts"
import {
  BarChart,
  BoxplotChart,
  HeatmapChart,
  LineChart,
  PieChart,
  ScatterChart,
} from "echarts/charts"
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components"
import { init, use } from "echarts/core"
import { CanvasRenderer } from "echarts/renderers"
import { useEffect, useRef } from "react"

use([
  BarChart,
  BoxplotChart,
  HeatmapChart,
  LineChart,
  PieChart,
  ScatterChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
])

type ChartInstance = ReturnType<typeof init>

/** Raster export of the current chart. */
export type EChartImage = {
  readonly dataUrl: string
  readonly width: number
  readonly height: number
}

/** Imperative handle exposed to the toolbar. */
export type EChartHandle = {
  readonly image: (type?: "png" | "jpeg") => EChartImage | null
}

type Props = {
  readonly option: EChartsOption
  readonly className?: string
  readonly label?: string
  readonly onReady?: (handle: EChartHandle) => void
}

/** Thin React wrapper around an ECharts canvas, resized with its container. */
export function EChart({ option, className, label, onReady }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ChartInstance | null>(null)
  const onReadyRef = useRef(onReady)

  useEffect(() => {
    onReadyRef.current = onReady
  }, [onReady])

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const chart = init(element)
    chartRef.current = chart
    onReadyRef.current?.({
      image: (type = "png") => ({
        dataUrl: chart.getDataURL({ type, pixelRatio: 2, backgroundColor: "transparent" }),
        width: chart.getWidth(),
        height: chart.getHeight(),
      }),
    })
    const observer = new ResizeObserver(() => {
      chart.resize()
    })
    observer.observe(element)

    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    chartRef.current?.setOption(option, true)
  }, [option])

  return (
    <div
      ref={containerRef}
      className={className ?? "chart-canvas"}
      role="img"
      aria-label={label ?? "Gráfico de resultados"}
    />
  )
}
