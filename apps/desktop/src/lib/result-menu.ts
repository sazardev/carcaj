import { EXPORT_FORMATS, type ExportFormat } from "./export"
import {
  type GridBounds,
  type GridSelection,
  type GridTarget,
  selectAll,
  targetSelection,
} from "./grid-selection"
import type { MenuItem } from "./menu"

type Options = {
  readonly target: GridTarget
  readonly bounds: GridBounds
  readonly columnName: string | null
  readonly selection: GridSelection | null
  readonly onCopy: (target: GridSelection, format: ExportFormat) => void
  readonly onDownload: (target: GridSelection, format: ExportFormat) => void
  readonly onProfile: (() => void) | null
  readonly onDetails: (() => void) | null
  readonly onSelect: (selection: GridSelection) => void
  readonly onClear: () => void
}

function formatItems(
  prefix: string,
  target: GridSelection,
  action: (target: GridSelection, format: ExportFormat) => void,
  copyableOnly: boolean,
): MenuItem[] {
  return EXPORT_FORMATS.filter((entry) => !copyableOnly || entry.copyable).map((entry) => ({
    id: `${prefix}-${entry.value}`,
    label: entry.label,
    hint: `.${entry.extension}`,
    onSelect: () => action(target, entry.value),
  }))
}

/** Builds the right-click menu for a cell, row or column of the result grid. */
export function buildResultMenu(options: Options): MenuItem[] {
  const { target, bounds } = options
  const primary = targetSelection(target, bounds)
  const label =
    target.kind === "cell"
      ? "celda"
      : target.kind === "row"
        ? `fila ${target.row + 1}`
        : `columna ${options.columnName ?? target.col + 1}`
  const row = target.kind === "row" ? target.row : target.kind === "cell" ? target.cell.row : null

  const items: MenuItem[] = [
    {
      id: "copy-target",
      label: `Copiar ${label}`,
      hint: "⌘C",
      onSelect: () => options.onCopy(primary, "tsv"),
    },
    {
      id: "copy-selection",
      label: "Copiar selección",
      disabled: options.selection === null,
      onSelect: () => {
        if (options.selection !== null) options.onCopy(options.selection, "tsv")
      },
    },
    {
      id: "copy-all",
      label: "Copiar todo",
      onSelect: () => options.onCopy(selectAll(bounds), "tsv"),
    },
    {
      id: "copy-as",
      label: "Copiar como",
      children: formatItems("copy", primary, options.onCopy, true),
    },
    {
      id: "download-as",
      label: "Descargar como",
      separatorBefore: true,
      children: formatItems("download", primary, options.onDownload, false),
    },
  ]

  if (options.onProfile !== null) {
    items.push({
      id: "profile",
      label: "Ver perfil de la columna",
      separatorBefore: true,
      onSelect: options.onProfile,
    })
  }
  if (options.onDetails !== null) {
    items.push({
      id: "details",
      label: row === null ? "Ver detalles" : `Ver detalles de la fila ${row + 1}`,
      onSelect: options.onDetails,
    })
  }

  items.push(
    {
      id: "select-target",
      label: `Seleccionar ${label}`,
      separatorBefore: true,
      onSelect: () => options.onSelect(primary),
    },
    {
      id: "select-all",
      label: "Seleccionar todo",
      onSelect: () => options.onSelect(selectAll(bounds)),
    },
    {
      id: "clear",
      label: "Limpiar selección",
      onSelect: options.onClear,
    },
  )

  return items
}
