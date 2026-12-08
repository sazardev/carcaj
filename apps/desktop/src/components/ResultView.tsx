import { lazy, memo, Suspense, useState } from "react"

import type { QueryTable } from "../lib/arrow"
import type { GridSelection, GridTarget } from "../lib/grid-selection"
import { selectAll } from "../lib/grid-selection"
import { buildResultMenu } from "../lib/result-menu"
import { useResultExport } from "../lib/use-result-export"
import { useTableState } from "../lib/use-table-state"
import { useTranslation } from "../lib/use-translation"
import { ColumnProfilePanel } from "./ColumnProfilePanel"
import { ContextMenu } from "./ContextMenu"
import { ResultTable } from "./ResultTable"
import { RowDetailsModal } from "./RowDetailsModal"
import { ResultActions } from "./result/ResultActions"
import { StatisticsPanel } from "./result/StatisticsPanel"

const ChartPanel = lazy(() =>
  import("./ChartPanel").then((module) => ({ default: module.ChartPanel })),
)

type View = "table" | "chart" | "stats"

type ContextMenuRequest = {
  readonly x: number
  readonly y: number
  readonly target: GridTarget
}

type Props = {
  readonly table: QueryTable
  readonly canLoadMore: boolean
  readonly onLoadMore: () => void
}

function ResultViewInner({ table, canLoadMore, onLoadMore }: Props) {
  const { t } = useTranslation()
  const [view, setView] = useState<View>("table")
  const [selection, setSelection] = useTableState<GridSelection | null>(table)
  const [profileColumn, setProfileColumn] = useTableState<number>(table)
  const [context, setContext] = useTableState<ContextMenuRequest>(table)
  const [detailsRow, setDetailsRow] = useTableState<number>(table)
  const { format, setFormat, notice, copyTarget, downloadTarget } = useResultExport(table)

  const bounds = { rows: table.rows.length, cols: table.columns.length }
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
                  setProfileColumn(contextColumn)
                },
          onDetails:
            contextRow === null
              ? null
              : () => {
                  setDetailsRow(contextRow)
                },
          onSelect: (next) => {
            setSelection(next)
          },
          onClear: () => {
            setSelection(null)
          },
        })

  return (
    <div className="result">
      <div className="result-toolbar">
        <fieldset className="view-switch">
          <legend className="sr-only">{t("result.view")}</legend>
          <button
            type="button"
            className={view === "table" ? "view-button active" : "view-button"}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            {t("result.table")}
          </button>
          <button
            type="button"
            className={view === "chart" ? "view-button active" : "view-button"}
            aria-pressed={view === "chart"}
            onClick={() => setView("chart")}
          >
            {t("result.chart")}
          </button>
          <button
            type="button"
            className={view === "stats" ? "view-button active" : "view-button"}
            aria-pressed={view === "stats"}
            onClick={() => setView("stats")}
          >
            {t("result.stats")}
          </button>
        </fieldset>
        <div className="result-meta" aria-live="polite">
          <span>{t("result.rows", { count: table.totalRows })}</span>
          <span>{t("result.columns", { count: table.columns.length })}</span>
          {table.rows.length < table.totalRows ? (
            <span>{t("result.showing", { count: table.rows.length })}</span>
          ) : null}
          {table.truncated ? <span className="warn">{t("result.truncated")}</span> : null}
        </div>
        {canLoadMore ? (
          <button type="button" className="button small" onClick={onLoadMore}>
            {t("result.loadMore")}
          </button>
        ) : null}
      </div>

      {view === "table" ? (
        <>
          <ResultActions
            selection={selection}
            format={format}
            notice={notice}
            onFormatChange={setFormat}
            onCopy={(target, targetFormat) => {
              void copyTarget(target, targetFormat)
            }}
            onDownload={downloadTarget}
            onSelectAll={() => {
              setSelection(selectAll(bounds))
            }}
            onClear={() => {
              setSelection(null)
            }}
          />

          {profileColumn !== null ? (
            <ColumnProfilePanel
              table={table}
              columnIndex={profileColumn}
              onClose={() => {
                setProfileColumn(null)
              }}
            />
          ) : null}

          <ResultTable
            table={table}
            selection={selection}
            onSelectionChange={(next) => {
              setSelection(next)
            }}
            onCopy={() => {
              void copyTarget(selection, format)
            }}
            onColumnProfile={(index) => {
              setProfileColumn(profileColumn === index ? null : index)
            }}
            onContextMenu={(request) => {
              setContext(request)
            }}
            selectedColumn={profileColumn}
          />
        </>
      ) : view === "chart" ? (
        <Suspense fallback={<p className="chart-empty">Cargando gráficos…</p>}>
          <ChartPanel table={table} />
        </Suspense>
      ) : (
        <StatisticsPanel table={table} />
      )}

      {context !== null ? (
        <ContextMenu
          x={context.x}
          y={context.y}
          label="Acciones del resultado"
          items={menuItems}
          onClose={() => {
            setContext(null)
          }}
        />
      ) : null}

      {detailsRow !== null ? (
        <RowDetailsModal
          table={table}
          row={detailsRow}
          onClose={() => {
            setDetailsRow(null)
          }}
        />
      ) : null}
    </div>
  )
}

export const ResultView = memo(ResultViewInner)
