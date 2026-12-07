import { useCallback, useMemo, useRef, useState } from "react"

import type { QueryTable } from "../lib/arrow"
import {
  AGGREGATION_LABELS,
  type Aggregation,
  buildChart,
  type ChartType,
  classifyColumn,
} from "../lib/chart-data"
import { downloadDataUrl, seriesToTsv } from "../lib/chart-export"
import {
  buildBoxOption,
  buildChartOption,
  buildHeatmapOption,
  readChartTheme,
} from "../lib/chart-options"
import { buildBoxData, buildHeatmapData } from "../lib/chart-statistics"
import { copyText, downloadText } from "../lib/export"
import { usePreferences } from "../lib/preferences-context"
import { EChart, type EChartHandle } from "./EChart"

const CHART_TYPES: readonly { readonly value: ChartType; readonly label: string }[] = [
  { value: "bar", label: "Barras" },
  { value: "line", label: "Líneas" },
  { value: "area", label: "Área" },
  { value: "donut", label: "Dona" },
  { value: "scatter", label: "Dispersión" },
  { value: "histogram", label: "Histograma" },
  { value: "box", label: "Caja" },
  { value: "heatmap", label: "Heatmap" },
  { value: "kpi", label: "KPI" },
]

const AGGREGATIONS: readonly Aggregation[] = ["sum", "avg", "count", "min", "max"]
const SPECIAL_TYPES: readonly ChartType[] = ["box", "heatmap"]

type Props = {
  readonly table: QueryTable
}

export function ChartPanel({ table }: Props) {
  const { resolvedTheme } = usePreferences()
  const [type, setType] = useState<ChartType>("bar")
  const [xIndex, setXIndex] = useState(0)
  const [yIndex, setYIndex] = useState(0)
  const [aggregation, setAggregation] = useState<Aggregation>("sum")
  const [notice, setNotice] = useState<string | null>(null)
  const chartRef = useRef<EChartHandle | null>(null)
  const handleReady = useCallback((handle: EChartHandle) => {
    chartRef.current = handle
  }, [])

  const kinds = useMemo(
    () => table.columns.map((_, index) => classifyColumn(table, index)),
    [table],
  )
  const columns = table.columns.map((column, index) => ({
    ...column,
    index,
    kind: kinds[index] ?? "categorical",
  }))
  const numeric = columns.filter((column) => column.kind === "numeric")
  const categorical = columns.filter((column) => column.kind === "categorical")
  const xOptions =
    type === "scatter" || type === "histogram"
      ? numeric
      : type === "box"
        ? [...categorical, ...numeric]
        : columns
  const yOptions =
    type === "scatter" || type === "box"
      ? numeric
      : type === "heatmap" || aggregation === "count"
        ? columns
        : numeric
  const pick = (options: readonly { readonly index: number }[], preferred: number): number =>
    options.find((column) => column.index === preferred)?.index ?? options[0]?.index ?? 0
  const xValue = pick(xOptions, xIndex)
  let yValue = pick(yOptions, yIndex)
  if (type === "heatmap" && yValue === xValue && yOptions.length > 1) {
    yValue = yOptions.find((column) => column.index !== xValue)?.index ?? yValue
  }

  const series = useMemo(
    () =>
      SPECIAL_TYPES.includes(type)
        ? null
        : buildChart(table, { type, xIndex: xValue, yIndex: yValue, aggregation }),
    [table, type, xValue, yValue, aggregation],
  )
  const boxData = useMemo(
    () => (type === "box" ? buildBoxData(table, xValue, yValue) : null),
    [table, type, xValue, yValue],
  )
  const heatmapData = useMemo(
    () => (type === "heatmap" ? buildHeatmapData(table, xValue, yValue) : null),
    [table, type, xValue, yValue],
  )

  // biome-ignore lint/correctness/useExhaustiveDependencies: resolvedTheme refreshes chart colors when the theme changes.
  const option = useMemo(() => {
    const theme = readChartTheme()
    if (type === "box") return boxData === null ? null : buildBoxOption(boxData, theme)
    if (type === "heatmap") {
      return heatmapData === null ? null : buildHeatmapOption(heatmapData, theme)
    }
    if (series === null || series.kind === "kpi") return null

    return buildChartOption(series, type, theme)
  }, [series, type, boxData, heatmapData, resolvedTheme])

  const needsX = type !== "kpi"
  const needsY = type !== "histogram"
  const needsAggregation =
    type !== "scatter" && type !== "histogram" && !SPECIAL_TYPES.includes(type)
  const typeLabel = CHART_TYPES.find((entry) => entry.value === type)?.label ?? "Gráfico"
  const xName = table.columns[xValue]?.name ?? "X"
  const yName = table.columns[yValue]?.name ?? "Y"
  const chartLabel =
    type === "box"
      ? `Caja de ${yName} por ${xName}`
      : type === "heatmap"
        ? `Mapa de calor de ${xName} y ${yName}`
        : series?.kind === "histogram"
          ? `Histograma de ${xName}`
          : series?.kind === "scatter"
            ? `Dispersión de ${xName} frente a ${yName}`
            : series?.kind === "category"
              ? `${typeLabel} de ${yName} por ${xName}`
              : typeLabel

  const exportText = useMemo(() => {
    if (type === "box") return boxData === null ? "" : seriesToTsv(boxData)
    if (type === "heatmap") return heatmapData === null ? "" : seriesToTsv(heatmapData)

    return series === null ? "" : seriesToTsv(series)
  }, [type, series, boxData, heatmapData])

  const downloadPng = () => {
    const image = chartRef.current?.image("png")
    if (!image) return
    downloadDataUrl(image.dataUrl, "carcaj-grafico.png")
  }

  const downloadSvg = () => {
    const markup = chartRef.current?.svg()
    if (!markup) return
    downloadText("carcaj-grafico.svg", "image/svg+xml", markup)
  }

  const downloadChartData = () => {
    if (exportText === "") return
    downloadText("carcaj-grafico.tsv", "text/tab-separated-values", exportText)
  }

  const copyData = async () => {
    if (exportText === "") return
    setNotice((await copyText(exportText)) ? "Datos copiados" : "No se pudo copiar")
  }

  const copyImage = async () => {
    const image = chartRef.current?.image("png")
    if (!image) return

    try {
      const blob = await (await fetch(image.dataUrl)).blob()
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })])
      setNotice("Imagen copiada")
    } catch {
      downloadDataUrl(image.dataUrl, "carcaj-grafico.png")
      setNotice("No se pudo copiar; PNG descargado")
    }
  }

  const downloadPdf = async () => {
    const image = chartRef.current?.image("png")
    if (!image) return

    const { jsPDF } = await import("jspdf")
    const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [1000, 700] })
    const scale = Math.min(952 / image.width, 600 / image.height)
    pdf.setFontSize(10)
    pdf.text(`Carcaj · ${chartLabel}`, 24, 24)
    pdf.addImage(image.dataUrl, "PNG", 24, 36, image.width * scale, image.height * scale)
    pdf.save("carcaj-grafico.pdf")
  }

  return (
    <div className="chart-panel">
      <div className="chart-controls">
        <label className="chart-field">
          <span>Tipo</span>
          <select
            value={type}
            onChange={(event) => {
              const next = CHART_TYPES.find((entry) => entry.value === event.target.value)
              if (next) setType(next.value)
            }}
          >
            {CHART_TYPES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>

        {needsX ? (
          <label className="chart-field">
            <span>{type === "histogram" ? "Columna" : "Eje X"}</span>
            <select value={xValue} onChange={(event) => setXIndex(Number(event.target.value))}>
              {xOptions.map((column) => (
                <option key={column.index} value={column.index}>
                  {column.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {needsY ? (
          <label className="chart-field">
            <span>{type === "kpi" ? "Métrica" : "Eje Y"}</span>
            <select value={yValue} onChange={(event) => setYIndex(Number(event.target.value))}>
              {yOptions.map((column) => (
                <option key={column.index} value={column.index}>
                  {column.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {needsAggregation ? (
          <label className="chart-field">
            <span>Agregación</span>
            <select
              value={aggregation}
              onChange={(event) => {
                const next = AGGREGATIONS.find((entry) => entry === event.target.value)
                if (next) setAggregation(next)
              }}
            >
              {AGGREGATIONS.map((entry) => (
                <option key={entry} value={entry}>
                  {AGGREGATION_LABELS[entry]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {series?.kind === "kpi" ? (
        <div className="kpi-card">
          <span>{series.label}</span>
          <strong>{series.value}</strong>
        </div>
      ) : option !== null ? (
        <EChart option={option} label={chartLabel} onReady={handleReady} />
      ) : (
        <p className="chart-empty">No hay datos compatibles con este gráfico.</p>
      )}

      {option !== null ? (
        <div className="chart-actions">
          <button type="button" className="button small" onClick={downloadPng}>
            PNG
          </button>
          <button type="button" className="button small" onClick={downloadSvg}>
            SVG
          </button>
          <button
            type="button"
            className="button small"
            onClick={() => {
              void downloadPdf()
            }}
          >
            PDF
          </button>
          <button
            type="button"
            className="button small"
            onClick={() => {
              void copyData()
            }}
            disabled={exportText === ""}
          >
            Copiar datos
          </button>
          <button
            type="button"
            className="button small"
            onClick={downloadChartData}
            disabled={exportText === ""}
          >
            Descargar datos
          </button>
          <button
            type="button"
            className="button small"
            onClick={() => {
              void copyImage()
            }}
          >
            Copiar imagen
          </button>
          {notice !== null ? (
            <span className="notice" role="status">
              {notice}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
