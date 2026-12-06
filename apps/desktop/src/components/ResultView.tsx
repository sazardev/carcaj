import { lazy, memo, Suspense, useEffect, useState } from "react"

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
import {
  type GridSelection,
  type GridTarget,
  selectAll,
  selectionSize,
} from "../lib/grid-selection"
import { buildResultMenu } from "../lib/result-menu"
import { ColumnProfilePanel } from "./ColumnProfilePanel"
import { ContextMenu } from "./ContextMenu"
import { ResultTable } from "./ResultTable"
import { RowDetailsModal } from "./RowDetailsModal"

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

type ContextState = {
  readonly table: QueryTable
  readonly menu: {
    readonly x: number
    readonly y: number
    readonly target: GridTarget
  }
}

type DetailsState = {
  readonly table: QueryTable
  readonly row: number
}

type Props = {
  readonly table: QueryTable
}

const EMPTY_SIZE = { rows: 0, cols: 0 }

function ResultViewInner({ table }: Props) {
  const [view, setView] = useState<View>("table")
  const [format, setFormat] = useState<ExportFormat>("tsv")
  const [selectionState, setSelectionState] = useState<SelectionState | null>(null)
  const [profileState, setProfileState] = useState<ProfileState | null>(null)
  const [noticeState, setNoticeState] = useState<NoticeState | null>(null)
  const [contextState, setContextState] = useState<ContextState | null>(null)
  const [detailsState, setDetailsState] = useState<DetailsState | null>(null)

  const selection =
    selectionState !== null && selectionState.table === table ? selectionState.selection : null
  const profileColumn =
    profileState !== null && profileState.table === table ? profileState.column : null
  const notice = noticeState !== null && noticeState.table === table ? noticeState.text : null
  const context = contextState !== null && contextState.table === table ? contextState.menu : null
  const detailsRow = detailsState !== null && detailsState.table === table ? detailsState.row : null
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

  const copyTarget = async (target: GridSelection | null, targetFormat: ExportFormat) => {
    if (targetFormat === "arrow") return

    const targetSize = target === null ? bounds : selectionSize(target)
    const header = target === null ? true : targetSize.rows > 1
    const copied = await copyText(serialize(selectionData(table, target), targetFormat, { header }))

    setNoticeState({
      table,
      text: copied
        ? `Copiado ${targetFormat.toUpperCase()} · ${targetSize.rows}×${targetSize.cols}`
        : "No se pudo copiar",
    })
  }

  const downloadTarget = (target: GridSelection | null, targetFormat: ExportFormat) => {
    const info = EXPORT_FORMATS.find((entry) => entry.value === targetFormat)
    if (info === undefined) return
    const name = exportFileName(targetFormat)

    if (targetFormat === "arrow") {
      if (table.ipc === undefined) {
        setNoticeState({ table, text: "Arrow IPC no disponible" })
        return
      }
      downloadBytes(name, info.mime, table.ipc)
    } else {
      downloadText(
        name,
        info.mime,
        serialize(selectionData(table, target), targetFormat, { header: true }),
      )
    }

    setNoticeState({ table, text: `Descargado ${name}` })
  }

  const contextColumn =
    context?.target.kind === "column"
      ? context.target.col
      : context?.target.kind === "cell"
        ? context.target.cell.col
        : null
  const contextRow =
    context?.target.kind === "row"
      ? context.target.row
      : context?.target.kind === "cell"
        ? context.target.cell.row
        : null
  const menuItems =
    context === null
      ? []
      : buildResultMenu({
          target: context.target,
          bounds,
          columnName: contextColumn === null ? null : (table.columns[contextColumn]?.name ?? null),
          selection,
          onCopy: (target, targetFormat) => {
            void copyTarget(target, targetFormat)
          },
          onDownload: (target, targetFormat) => {
            downloadTarget(target, targetFormat)
          },
          onProfile:
            contextColumn === null
              ? null
              : () => {
                  setProfileState({ table, column: contextColumn })
                },
          onDetails:
            contextRow === null
              ? null
              : () => {
                  setDetailsState({ table, row: contextRow })
                },
          onSelect: (next) => {
            setSelectionState({ table, selection: next })
          },
          onClear: () => {
            setSelectionState({ table, selection: null })
          },
        })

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
        <div className="result-meta" aria-live="polite">
          <span>{table.totalRows} filas</span>
          <span>{table.columns.length} columnas</span>
          {table.rows.length < table.totalRows ? <span>mostrando {table.rows.length}</span> : null}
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
                void copyTarget(selection, format)
              }}
              disabled={format === "arrow"}
            >
              Copiar
            </button>
            <button
              type="button"
              className="button small"
              onClick={() => {
                downloadTarget(selection, format)
              }}
            >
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
              void copyTarget(selection, format)
            }}
            onColumnProfile={(index) => {
              setProfileState(profileColumn === index ? null : { table, column: index })
            }}
            onContextMenu={(request) => {
              setContextState({ table, menu: request })
            }}
            selectedColumn={profileColumn}
          />

          <p className="grid-hint">
            Flechas mover · Shift + flechas seleccionar · Shift + Espacio fila · Ctrl + Espacio
            columna · Ctrl + A todo · Ctrl + C copiar · clic derecho para más acciones
          </p>
        </>
      ) : (
        <Suspense fallback={<p className="chart-empty">Cargando gráficos…</p>}>
          <ChartPanel table={table} />
        </Suspense>
      )}

      {context !== null ? (
        <ContextMenu
          x={context.x}
          y={context.y}
          label="Acciones del resultado"
          items={menuItems}
          onClose={() => {
            setContextState(null)
          }}
        />
      ) : null}

      {detailsRow !== null ? (
        <RowDetailsModal
          table={table}
          row={detailsRow}
          onClose={() => {
            setDetailsState(null)
          }}
        />
      ) : null}
    </div>
  )
}

export const ResultView = memo(ResultViewInner)
