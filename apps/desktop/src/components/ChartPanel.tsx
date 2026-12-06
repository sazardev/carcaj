import { useMemo, useState } from "react"

import type { QueryTable } from "../lib/arrow"
import {
  AGGREGATION_LABELS,
  type Aggregation,
  buildChart,
  type ChartType,
  classifyColumn,
} from "../lib/chart-data"
import { buildChartOption, readChartTheme } from "../lib/chart-options"
import { usePreferences } from "../lib/preferences-context"
import { EChart } from "./EChart"

const CHART_TYPES: readonly { readonly value: ChartType; readonly label: string }[] = [
  { value: "bar", label: "Barras" },
  { value: "line", label: "Líneas" },
  { value: "area", label: "Área" },
  { value: "donut", label: "Dona" },
  { value: "scatter", label: "Dispersión" },
  { value: "histogram", label: "Histograma" },
  { value: "kpi", label: "KPI" },
]

const AGGREGATIONS: readonly Aggregation[] = ["sum", "avg", "count", "min", "max"]

type Props = {
  readonly table: QueryTable
}

export function ChartPanel({ table }: Props) {
  const { resolvedTheme } = usePreferences()
  const [type, setType] = useState<ChartType>("bar")
  const [xIndex, setXIndex] = useState(0)
  const [yIndex, setYIndex] = useState(0)
  const [aggregation, setAggregation] = useState<Aggregation>("sum")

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
  const xOptions = type === "scatter" || type === "histogram" ? numeric : columns
  const yOptions = type === "scatter" ? numeric : aggregation === "count" ? columns : numeric
  const xValue =
    xOptions.find((column) => column.index === xIndex)?.index ?? xOptions[0]?.index ?? 0
  const yValue =
    yOptions.find((column) => column.index === yIndex)?.index ?? yOptions[0]?.index ?? 0

  const series = useMemo(
    () => buildChart(table, { type, xIndex: xValue, yIndex: yValue, aggregation }),
    [table, type, xValue, yValue, aggregation],
  )

  // biome-ignore lint/correctness/useExhaustiveDependencies: resolvedTheme refreshes chart colors when the theme changes.
  const option = useMemo(() => {
    if (series === null || series.kind === "kpi") return null

    return buildChartOption(series, type, readChartTheme())
  }, [series, type, resolvedTheme])

  const needsX = type !== "kpi"
  const needsY = type !== "histogram"
  const needsAggregation = type !== "scatter" && type !== "histogram"
  const typeLabel = CHART_TYPES.find((entry) => entry.value === type)?.label ?? "Gráfico"
  const xName = table.columns[xValue]?.name ?? "X"
  const yName = table.columns[yValue]?.name ?? "Y"
  const chartLabel =
    series?.kind === "histogram"
      ? `Histograma de ${xName}`
      : series?.kind === "scatter"
        ? `Dispersión de ${xName} frente a ${yName}`
        : series?.kind === "category"
          ? `${typeLabel} de ${yName} por ${xName}`
          : typeLabel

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
        <EChart option={option} label={chartLabel} />
      ) : (
        <p className="chart-empty">No hay datos compatibles con este gráfico.</p>
      )}

      <p className="chart-note">
        {table.rows.length} filas mostradas
        {series?.kind === "category" && series.truncated ? " · series limitadas" : ""}
      </p>
    </div>
  )
}
