import type { EChartsOption } from "echarts"
import { BarChart, LineChart, PieChart, ScatterChart } from "echarts/charts"
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components"
import { init, use } from "echarts/core"
import { CanvasRenderer } from "echarts/renderers"
import { useEffect, useRef } from "react"

use([
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer,
])

type ChartInstance = ReturnType<typeof init>

type Props = {
  readonly option: EChartsOption
  readonly className?: string
  readonly label?: string
}

/** Thin React wrapper around an ECharts canvas, resized with its container. */
export function EChart({ option, className, label }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ChartInstance | null>(null)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const chart = init(element)
    chartRef.current = chart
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
