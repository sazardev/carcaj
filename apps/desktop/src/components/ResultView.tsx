import { lazy, Suspense, useEffect, useState } from "react"

import type { QueryTable } from "../lib/arrow"
import {
  copyText,
  downloadBytes,
  downloadText,
  EXPORT_FORMATS,
  type ExportFormat,
  exportFileName,
  selectionData,
  serialize,
} from "../lib/export"
import { type GridSelection, selectAll, selectionSize } from "../lib/grid-selection"
import { ColumnProfilePanel } from "./ColumnProfilePanel"
import { ResultTable } from "./ResultTable"

const ChartPanel = lazy(() =>
  import("./ChartPanel").then((module) => ({ default: module.ChartPanel })),
)

type View = "table" | "chart"

type SelectionState = {
  readonly table: QueryTable
  readonly selection: GridSelection | null
}

type ProfileState = {
  readonly table: QueryTable
  readonly column: number
}

type NoticeState = {
  readonly table: QueryTable
  readonly text: string
}

type Props = {
  readonly table: QueryTable
}

const EMPTY_SIZE = { rows: 0, cols: 0 }

export function ResultView({ table }: Props) {
  const [view, setView] = useState<View>("table")
  const [format, setFormat] = useState<ExportFormat>("tsv")
  const [selectionState, setSelectionState] = useState<SelectionState | null>(null)
  const [profileState, setProfileState] = useState<ProfileState | null>(null)
  const [noticeState, setNoticeState] = useState<NoticeState | null>(null)

  const selection =
    selectionState !== null && selectionState.table === table ? selectionState.selection : null
  const profileColumn =
    profileState !== null && profileState.table === table ? profileState.column : null
  const notice = noticeState !== null && noticeState.table === table ? noticeState.text : null
  const bounds = { rows: table.rows.length, cols: table.columns.length }
  const size = selection === null ? EMPTY_SIZE : selectionSize(selection)

  useEffect(() => {
    if (notice === null) return

    const timer = window.setTimeout(() => {
      setNoticeState(null)
    }, 2400)

    return () => {
      window.clearTimeout(timer)
    }
  }, [notice])

  const handleCopy = async () => {
    if (format === "arrow") return

    const header = selection === null ? true : size.rows > 1
    const copied = await copyText(serialize(selectionData(table, selection), format, { header }))
    const copiedSize = selection === null ? bounds : size

    setNoticeState({
      table,
      text: copied
        ? `Copiado ${format.toUpperCase()} · ${copiedSize.rows}×${copiedSize.cols}`
        : "No se pudo copiar",
    })
  }

  const handleDownload = () => {
    const info = EXPORT_FORMATS.find((entry) => entry.value === format)
    if (info === undefined) return
    const name = exportFileName(format)

    if (format === "arrow") {
      if (table.ipc === undefined) {
        setNoticeState({ table, text: "Arrow IPC no disponible" })
        return
      }
      downloadBytes(name, info.mime, table.ipc)
    } else {
      downloadText(
        name,
        info.mime,
        serialize(selectionData(table, selection), format, { header: true }),
      )
    }

    setNoticeState({ table, text: `Descargado ${name}` })
  }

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

      {view === "table" ? (
        <>
          <div className="result-actions">
            <span className="selection-summary">
              {selection === null
                ? "Sin selección · se copia todo"
                : `${size.rows} × ${size.cols} celdas`}
            </span>
            <label className="export-field">
              <span>Formato</span>
              <select
                value={format}
                onChange={(event) => {
                  const next = EXPORT_FORMATS.find((entry) => entry.value === event.target.value)
                  if (next) setFormat(next.value)
                }}
              >
                {EXPORT_FORMATS.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="button small"
              onClick={() => {
                void handleCopy()
              }}
              disabled={format === "arrow"}
            >
              Copiar
            </button>
            <button type="button" className="button small" onClick={handleDownload}>
              Descargar
            </button>
            <button
              type="button"
              className="button ghost small"
              onClick={() => {
                setSelectionState({ table, selection: selectAll(bounds) })
              }}
            >
              Todo
            </button>
            <button
              type="button"
              className="button ghost small"
              onClick={() => {
                setSelectionState({ table, selection: null })
              }}
            >
              Limpiar
            </button>
            {notice !== null ? (
              <span className="notice" role="status">
                {notice}
              </span>
            ) : null}
          </div>

          {profileColumn !== null ? (
            <ColumnProfilePanel
              table={table}
              columnIndex={profileColumn}
              onClose={() => {
                setProfileState(null)
              }}
            />
          ) : null}

          <ResultTable
            table={table}
            selection={selection}
            onSelectionChange={(next) => {
              setSelectionState({ table, selection: next })
            }}
            onCopy={() => {
              void handleCopy()
            }}
            onColumnProfile={(index) => {
              setProfileState(profileColumn === index ? null : { table, column: index })
            }}
            selectedColumn={profileColumn}
          />

          <p className="grid-hint">
            Flechas mover · Shift + flechas seleccionar · Shift + Espacio fila · Ctrl + Espacio
            columna · Ctrl + A todo · Ctrl + C copiar
          </p>
        </>
      ) : (
        <Suspense fallback={<p className="chart-empty">Cargando gráficos…</p>}>
          <ChartPanel table={table} />
        </Suspense>
      )}
    </div>
  )
}
