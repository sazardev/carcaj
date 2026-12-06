// biome-ignore-all lint/suspicious/noArrayIndexKey: Arrow columns are positional and may repeat names.
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

import type { QueryTable } from "../lib/arrow"
import { copyText, type ExportData, serialize } from "../lib/export"

type Props = {
  readonly table: QueryTable
  readonly row: number
  readonly onClose: () => void
}

/** Modal with every column/value of one result row and copy actions. */
export function RowDetailsModal({ table, row, onClose }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const values = table.rows[row] ?? []
  const data: ExportData = {
    columns: table.columns.map((column) => column.name),
    types: table.columns.map((column) => column.type),
    rows: [values],
  }

  useEffect(() => {
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialogRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose()
        return
      }
      if (event.key !== "Tab") return

      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      )
      const first = focusable[0]
      const last = focusable.at(-1)
      if (first === undefined || last === undefined) return

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKeyDown)

    return () => {
      document.removeEventListener("keydown", onKeyDown)
      restoreRef.current?.focus()
    }
  }, [onClose])

  const copy = async (format: "tsv" | "json") => {
    const copied = await copyText(serialize(data, format, { header: true }))
    setNotice(copied ? "Copiado" : "No se pudo copiar")
  }

  return createPortal(
    <div className="modal-backdrop">
      <div
        ref={dialogRef}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Detalles de la fila ${row + 1}`}
        tabIndex={-1}
      >
        <header className="modal-head">
          <div>
            <span className="modal-title">Fila {row + 1}</span>
            <span className="modal-sub">{table.columns.length} columnas</span>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar">
            ×
          </button>
        </header>

        <dl className="row-details">
          {table.columns.map((column, index) => (
            <div key={`${column.name}-${index}`}>
              <dt>
                {column.name}
                <small>{column.type}</small>
              </dt>
              <dd>{values[index] ?? "∅"}</dd>
            </div>
          ))}
        </dl>

        <footer className="modal-actions">
          {notice !== null ? (
            <span className="notice" role="status">
              {notice}
            </span>
          ) : null}
          <button
            type="button"
            className="button small"
            onClick={() => {
              void copy("tsv")
            }}
          >
            Copiar fila
          </button>
          <button
            type="button"
            className="button small"
            onClick={() => {
              void copy("json")
            }}
          >
            Copiar JSON
          </button>
          <button type="button" className="button primary small" onClick={onClose}>
            Cerrar
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
