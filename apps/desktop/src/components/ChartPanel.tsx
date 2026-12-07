import { useCallback, useMemo, useRef, useState } from "react"

import type { QueryTable } from "../lib/arrow"
import { CHART_GROUP_LABELS, CHART_TYPES, type ChartGroup, chartMeta } from "../lib/chart-catalog"
import {
  AGGREGATION_LABELS,
  type Aggregation,
  type ChartType,
  classifyColumn,
} from "../lib/chart-data"
import { downloadDataUrl } from "../lib/chart-export"
import { readChartTheme } from "../lib/chart-options"
import { buildChartView } from "../lib/chart-view"
import { copyText, downloadText } from "../lib/export"
import { usePreferences } from "../lib/preferences-context"
import { EChart, type EChartHandle } from "./EChart"

const AGGREGATIONS: readonly Aggregation[] = ["sum", "avg", "count", "min", "max"]
const GROUPS: readonly ChartGroup[] = ["basic", "advanced", "three"]

type Props = {
  readonly table: QueryTable
}

function xLabel(type: ChartType): string {
  if (type === "histogram" || type === "radar") return "Columna"
  if (type === "sankey") return "Origen"
  if (type === "treemap" || type === "sunburst") return "Nivel 1"
  if (type === "candlestick") return "Categoría"

  return "Eje X"
}

function yLabel(type: ChartType): string {
  if (type === "kpi" || type === "gauge") return "Métrica"
  if (type === "sankey") return "Destino"
  if (type === "treemap" || type === "sunburst") return "Nivel 2"
  if (type === "scatter3d" || type === "bar3d" || type === "surface") return "Eje Y"

  return "Eje Y"
}

export function ChartPanel({ table }: Props) {
  const { resolvedTheme } = usePreferences()
  const [type, setType] = useState<ChartType>("bar")
  const [xIndex, setXIndex] = useState(0)
  const [yIndex, setYIndex] = useState(0)
  const [zIndex, setZIndex] = useState(0)
  const [aggregation, setAggregation] = useState<Aggregation>("sum")
  const [notice, setNotice] = useState<string | null>(null)
  const chartRef = useRef<EChartHandle | null>(null)
  const handleReady = useCallback((handle: EChartHandle) => {
    chartRef.current = handle
  }, [])

  const meta = chartMeta(type)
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
  const xOptions = meta.x === "numeric" ? numeric : meta.x === "category" ? categorical : columns
  const yOptions = meta.y === "numeric" ? numeric : meta.y === "category" ? categorical : columns
  const zOptions =
    meta.z === "numeric" ? numeric : meta.z === "any" ? columns : ([] as typeof columns)
  const pick = (options: readonly { readonly index: number }[], preferred: number): number =>
    options.find((column) => column.index === preferred)?.index ?? options[0]?.index ?? 0
  const xValue = pick(xOptions, xIndex)
  let yValue = pick(yOptions, yIndex)
  const distinctAxes =
    type === "heatmap" || type === "geo" || type === "scatter" || meta.z !== "none"
  if (distinctAxes && yValue === xValue && yOptions.length > 1) {
    yValue = yOptions.find((column) => column.index !== xValue)?.index ?? yValue
  }
  let zValue = pick(zOptions, zIndex)
  if (meta.z !== "none" && zOptions.length > 1 && (zValue === xValue || zValue === yValue)) {
    zValue =
      zOptions.find((column) => column.index !== xValue && column.index !== yValue)?.index ?? zValue
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: resolvedTheme refreshes chart colors when the theme changes.
  const view = useMemo(
    () =>
      buildChartView(
        table,
        { type, xIndex: xValue, yIndex: yValue, zIndex: zValue, aggregation },
        readChartTheme(),
      ),
    [table, type, xValue, yValue, zValue, aggregation, resolvedTheme],
  )

  const exportText = view.kind === "chart" ? view.exportText : ""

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
    pdf.text(`Carcaj · ${view.label}`, 24, 24)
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
              const next = CHART_TYPES.find((entry) => entry.type === event.target.value)
              if (next) setType(next.type)
            }}
          >
            {GROUPS.map((group) => (
              <optgroup key={group} label={CHART_GROUP_LABELS[group]}>
                {CHART_TYPES.filter((entry) => entry.group === group).map((entry) => (
                  <option key={entry.type} value={entry.type}>
                    {entry.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        {meta.x !== "none" ? (
          <label className="chart-field">
            <span>{xLabel(type)}</span>
            <select value={xValue} onChange={(event) => setXIndex(Number(event.target.value))}>
              {xOptions.map((column) => (
                <option key={column.index} value={column.index}>
                  {column.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {meta.y !== "none" ? (
          <label className="chart-field">
            <span>{yLabel(type)}</span>
            <select value={yValue} onChange={(event) => setYIndex(Number(event.target.value))}>
              {yOptions.map((column) => (
                <option key={column.index} value={column.index}>
                  {column.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {meta.z !== "none" ? (
          <label className="chart-field">
            <span>Eje Z</span>
            <select value={zValue} onChange={(event) => setZIndex(Number(event.target.value))}>
              {zOptions.map((column) => (
                <option key={column.index} value={column.index}>
                  {column.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {meta.aggregation ? (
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

      {view.kind === "kpi" ? (
        <div className="kpi-card">
          <span>{view.label}</span>
          <strong>{view.value}</strong>
        </div>
      ) : view.kind === "chart" ? (
        <EChart option={view.option} label={view.label} gl={view.three} onReady={handleReady} />
      ) : (
        <p className="chart-empty">{view.label}</p>
      )}

      {view.kind === "chart" ? (
        <div className="chart-actions">
          <button type="button" className="button small" onClick={downloadPng}>
            PNG
          </button>
          {view.three ? null : (
            <button type="button" className="button small" onClick={downloadSvg}>
              SVG
            </button>
          )}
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
