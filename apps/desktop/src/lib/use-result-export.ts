import { useEffect, useState } from "react"

import type { QueryTable } from "./arrow"
import {
  copyText,
  downloadBytes,
  downloadText,
  EXPORT_FORMATS,
  type ExportFormat,
  exportFileName,
  selectionData,
  serialize,
} from "./export"
import { type GridSelection, selectionSize } from "./grid-selection"
import { tableToParquet } from "./parquet"

function selectionTable(table: QueryTable, target: GridSelection | null): QueryTable {
  if (target === null) return table
  const data = selectionData(table, target)

  return {
    columns: data.columns.map((name, index) => ({ name, type: data.types[index] ?? "" })),
    rows: data.rows,
    totalRows: data.rows.length,
    truncated: false,
  }
}

type ResultExport = {
  readonly format: ExportFormat
  readonly setFormat: (format: ExportFormat) => void
  readonly notice: string | null
  readonly copyTarget: (target: GridSelection | null, format: ExportFormat) => Promise<void>
  readonly downloadTarget: (target: GridSelection | null, format: ExportFormat) => void
}

/** Copy/download a result selection in the chosen format, with a short notice. */
export function useResultExport(table: QueryTable): ResultExport {
  const [format, setFormat] = useState<ExportFormat>("tsv")
  const [noticeState, setNoticeState] = useState<{
    readonly table: QueryTable
    readonly text: string
  } | null>(null)
  const notice = noticeState !== null && noticeState.table === table ? noticeState.text : null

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
    if (targetFormat === "arrow" || targetFormat === "parquet") return

    const bounds = { rows: table.rows.length, cols: table.columns.length }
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
    } else if (targetFormat === "parquet") {
      downloadBytes(name, info.mime, tableToParquet(selectionTable(table, target)))
    } else {
      downloadText(
        name,
        info.mime,
        serialize(selectionData(table, target), targetFormat, { header: true }),
      )
    }

    setNoticeState({ table, text: `Descargado ${name}` })
  }

  return { format, setFormat, notice, copyTarget, downloadTarget }
}
