import type { EChartsOption } from "echarts"
import {
  BarChart,
  BoxplotChart,
  CandlestickChart,
  EffectScatterChart,
  FunnelChart,
  GaugeChart,
  GraphChart,
  HeatmapChart,
  LineChart,
  ParallelChart,
  PieChart,
  RadarChart,
  SankeyChart,
  ScatterChart,
  SunburstChart,
  ThemeRiverChart,
  TreeChart,
  TreemapChart,
} from "echarts/charts"
import {
  DataZoomComponent,
  GeoComponent,
  GridComponent,
  LegendComponent,
  ParallelComponent,
  PolarComponent,
  RadarComponent,
  SingleAxisComponent,
  TooltipComponent,
  VisualMapComponent,
} from "echarts/components"
import { init, use } from "echarts/core"
import { CanvasRenderer, SVGRenderer } from "echarts/renderers"
import { useEffect, useRef, useState } from "react"

use([
  BarChart,
  BoxplotChart,
  CandlestickChart,
  EffectScatterChart,
  FunnelChart,
  GaugeChart,
  GraphChart,
  HeatmapChart,
  LineChart,
  ParallelChart,
  PieChart,
  RadarChart,
  SankeyChart,
  ScatterChart,
  SunburstChart,
  ThemeRiverChart,
  TreeChart,
  TreemapChart,
  DataZoomComponent,
  GeoComponent,
  GridComponent,
  LegendComponent,
  ParallelComponent,
  PolarComponent,
  RadarComponent,
  SingleAxisComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
  SVGRenderer,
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
  readonly svg: () => string | null
}

type Props = {
  readonly option: EChartsOption
  readonly className?: string
  readonly label?: string
  /** Loads the WebGL extension before drawing (3D series). */
  readonly gl?: boolean
  readonly onReady?: (handle: EChartHandle) => void
}

function createHandle(chart: ChartInstance): EChartHandle {
  return {
    image: (type = "png") => ({
      dataUrl: chart.getDataURL({ type, pixelRatio: 2, backgroundColor: "transparent" }),
      width: chart.getWidth(),
      height: chart.getHeight(),
    }),
    svg: () => {
      const holder = document.createElement("div")
      holder.style.position = "fixed"
      holder.style.left = "-10000px"
      holder.style.width = `${chart.getWidth()}px`
      holder.style.height = `${chart.getHeight()}px`
      document.body.append(holder)
      const svgChart = init(holder, undefined, { renderer: "svg" })
      svgChart.setOption(optionOf(chart), true)
      const markup = svgChart.renderToSVGString()
      svgChart.dispose()
      holder.remove()

      return markup
    },
  }
}

/** Last option applied to a chart instance, kept for the SVG re-render. */
const appliedOptions = new WeakMap<ChartInstance, EChartsOption>()

function optionOf(chart: ChartInstance): EChartsOption {
  return appliedOptions.get(chart) ?? {}
}

/** Thin React wrapper around an ECharts canvas, resized with its container. */
export function EChart({ option, className, label, gl = false, onReady }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ChartInstance | null>(null)
  const optionRef = useRef(option)
  const onReadyRef = useRef(onReady)
  const [glActive, setGlActive] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    onReadyRef.current = onReady
  }, [onReady])

  // Re-initializes when the WebGL extension finishes registering, so the 3D
  // series are drawn by a chart created with the full registry.
  // biome-ignore lint/correctness/useExhaustiveDependencies: glActive intentionally re-creates the chart.
  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const chart = init(element)
    chartRef.current = chart
    onReadyRef.current?.(createHandle(chart))
    try {
      chart.setOption(optionRef.current, true)
      appliedOptions.set(chart, optionRef.current)
      setFailed(false)
    } catch {
      setFailed(true)
    }
    const observer = new ResizeObserver(() => {
      chart.resize()
    })
    observer.observe(element)

    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [glActive])

  useEffect(() => {
    optionRef.current = option
    let active = true
    const apply = () => {
      const chart = chartRef.current
      if (!chart) return
      try {
        chart.setOption(optionRef.current, true)
        appliedOptions.set(chart, optionRef.current)
        setFailed(false)
      } catch {
        // WebGL may be unavailable in some webviews; keep the app alive.
        setFailed(true)
      }
    }

    if (!gl || glActive) {
      apply()

      return
    }
    import("echarts-gl")
      .then(() => {
        if (active) setGlActive(true)
      })
      .catch(() => {
        if (active) setFailed(true)
      })

    return () => {
      active = false
    }
  }, [option, gl, glActive])

  return (
    <>
      <div
        ref={containerRef}
        className={className ?? "chart-canvas"}
        style={failed ? { visibility: "hidden" } : undefined}
        role="img"
        aria-label={label ?? "Gráfico de resultados"}
      />
      {failed ? (
        <p className="chart-empty">No se pudo dibujar el gráfico (¿WebGL disponible?).</p>
      ) : null}
    </>
  )
}
