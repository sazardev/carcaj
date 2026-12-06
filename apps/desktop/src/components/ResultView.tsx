import { lazy, Suspense, useState } from "react"

import type { QueryTable } from "../lib/arrow"
import { ColumnProfilePanel } from "./ColumnProfilePanel"
import { ResultTable } from "./ResultTable"

const ChartPanel = lazy(() =>
  import("./ChartPanel").then((module) => ({ default: module.ChartPanel })),
)

type View = "table" | "chart"

type Selection = {
  readonly table: QueryTable
  readonly column: number
}

type Props = {
  readonly table: QueryTable
}

export function ResultView({ table }: Props) {
  const [view, setView] = useState<View>("table")
  const [selection, setSelection] = useState<Selection | null>(null)
  const column = selection !== null && selection.table === table ? selection.column : null

  return (
    <div className="result">
      <div className="result-toolbar">
        <fieldset className="view-switch">
          <legend className="sr-only">Vista del resultado</legend>
          <button
            type="button"
            className={view === "table" ? "view-button active" : "view-button"}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            Tabla
          </button>
          <button
            type="button"
            className={view === "chart" ? "view-button active" : "view-button"}
            aria-pressed={view === "chart"}
            onClick={() => setView("chart")}
          >
            Gráfico
          </button>
        </fieldset>
        <div className="result-meta">
          <span>{table.totalRows} filas</span>
          <span>{table.columns.length} columnas</span>
          {table.truncated ? <span className="warn">truncado por límite</span> : null}
        </div>
      </div>

      {column !== null ? (
        <ColumnProfilePanel table={table} columnIndex={column} onClose={() => setSelection(null)} />
      ) : null}

      {view === "table" ? (
        <ResultTable
          table={table}
          selectedColumn={column}
          onColumnSelect={(index) =>
            setSelection(column === index ? null : { table, column: index })
          }
        />
      ) : (
        <Suspense fallback={<p className="chart-empty">Cargando gráficos…</p>}>
          <ChartPanel table={table} />
        </Suspense>
      )}
    </div>
  )
}
