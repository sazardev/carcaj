// biome-ignore-all lint/suspicious/noArrayIndexKey: Arrow column names may repeat.
import { useMemo, useState } from "react"

import type { QueryTable } from "../../lib/arrow"
import { formatNumber } from "../../lib/chart-data"
import { copyText } from "../../lib/export"
import { type ColumnStatistics, summarizeColumns } from "../../lib/statistics"

type Props = {
  readonly table: QueryTable
}

function number(value: number | null): string {
  return value === null ? "∅" : formatNumber(value)
}

function toCsv(summaries: readonly ColumnStatistics[]): string {
  const header = "column,type,count,nulls,distinct,min,q1,median,mean,q3,max,stddev"
  const rows = summaries.map((summary) =>
    [
      summary.name,
      summary.type,
      summary.count,
      summary.nulls,
      summary.distinct,
      summary.min,
      summary.q1,
      summary.median,
      summary.mean,
      summary.q3,
      summary.max,
      summary.stdDev,
    ]
      .map((value) => (value === null ? "" : String(value)))
      .join(","),
  )

  return [header, ...rows].join("\n")
}

/** Descriptive statistics for every column of the current result. */
export function StatisticsPanel({ table }: Props) {
  const summaries = useMemo(() => summarizeColumns(table), [table])
  const [notice, setNotice] = useState<string | null>(null)

  const copy = async () => {
    const copied = await copyText(toCsv(summaries))
    setNotice(copied ? "CSV copiado" : "No se pudo copiar")
  }

  return (
    <div className="statistics">
      <div className="statistics-actions">
        <span className="mono">
          {summaries.length} columnas · {table.rows.length} filas
        </span>
        <button
          type="button"
          className="button small"
          onClick={() => {
            void copy()
          }}
        >
          Copiar CSV
        </button>
        {notice !== null ? (
          <span className="notice" role="status">
            {notice}
          </span>
        ) : null}
      </div>

      {summaries.length === 0 ? (
        <p className="empty">La consulta no devolvió columnas.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "columna",
                  "tipo",
                  "n",
                  "nulos",
                  "distintos",
                  "mín",
                  "p25",
                  "mediana",
                  "media",
                  "p75",
                  "máx",
                  "desv",
                ].map((label) => (
                  <th key={label}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summaries.map((summary, index) => (
                <tr key={`${summary.name}-${index}`}>
                  <td>{summary.name}</td>
                  <td>{summary.type}</td>
                  <td>{summary.count}</td>
                  <td>{summary.nulls}</td>
                  <td>{summary.distinct}</td>
                  <td>{number(summary.min)}</td>
                  <td>{number(summary.q1)}</td>
                  <td>{number(summary.median)}</td>
                  <td>{number(summary.mean)}</td>
                  <td>{number(summary.q3)}</td>
                  <td>{number(summary.max)}</td>
                  <td>{number(summary.stdDev)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
