// biome-ignore-all lint/suspicious/noArrayIndexKey: the result grid is an immutable positional snapshot.
import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  useEffect,
  useRef,
  useState,
} from "react"

import type { QueryTable } from "../lib/arrow"
import {
  type Cell,
  type GridSelection,
  type GridTarget,
  isCellSelected,
  moveFocus,
  selectAll,
  selectColumn,
  selectionRect,
  selectRow,
} from "../lib/grid-selection"

type Props = {
  readonly table: QueryTable
  readonly selection: GridSelection | null
  readonly onSelectionChange: (selection: GridSelection | null) => void
  readonly onCopy: () => void
  readonly onColumnProfile: (index: number) => void
  readonly onContextMenu: (request: {
    readonly x: number
    readonly y: number
    readonly target: GridTarget
  }) => void
  readonly selectedColumn: number | null
}

type ActiveState = {
  readonly table: QueryTable
  readonly cell: Cell
}

const ORIGIN: Cell = { row: 0, col: 0 }

export function ResultTable({
  table,
  selection,
  onSelectionChange,
  onCopy,
  onColumnProfile,
  onContextMenu,
  selectedColumn,
}: Props) {
  const tableRef = useRef<HTMLTableElement>(null)
  const [activeState, setActiveState] = useState<ActiveState | null>(null)
  const [dragging, setDragging] = useState(false)
  const bounds = { rows: table.rows.length, cols: table.columns.length }
  const active = activeState !== null && activeState.table === table ? activeState.cell : ORIGIN
  const rect = selection !== null ? selectionRect(selection) : null

  const setActive = (cell: Cell) => {
    setActiveState({ table, cell })
  }

  useEffect(() => {
    if (!dragging) return

    const stop = () => {
      setDragging(false)
    }
    window.addEventListener("mouseup", stop)

    return () => {
      window.removeEventListener("mouseup", stop)
    }
  }, [dragging])

  const focusCell = (cell: Cell) => {
    tableRef.current?.querySelector<HTMLElement>(`[data-cell="${cell.row}-${cell.col}"]`)?.focus()
  }

  const applyMove = (next: GridSelection) => {
    onSelectionChange(next)
    setActive(next.focus)
    focusCell(next.focus)
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLTableCellElement>, cell: Cell) => {
    const mod = event.metaKey || event.ctrlKey
    const base = selection ?? { anchor: cell, focus: cell }
    const key = event.key

    if (mod && key.toLowerCase() === "c") {
      event.preventDefault()
      onCopy()
      return
    }
    if (mod && key.toLowerCase() === "a") {
      event.preventDefault()
      onSelectionChange(selectAll(bounds))
      return
    }
    if (key === "Escape") {
      onSelectionChange(null)
      return
    }
    if (key === " " && event.shiftKey) {
      event.preventDefault()
      onSelectionChange(selectRow(cell.row, bounds.cols))
      return
    }
    if (key === " " && mod) {
      event.preventDefault()
      onSelectionChange(selectColumn(cell.col, bounds.rows))
      return
    }

    if (key === "Home" || key === "End") {
      event.preventDefault()
      const focus = {
        row: mod ? (key === "Home" ? 0 : bounds.rows - 1) : base.focus.row,
        col: key === "Home" ? 0 : bounds.cols - 1,
      }
      applyMove(event.shiftKey ? { anchor: base.anchor, focus } : { anchor: focus, focus })
      return
    }

    if (key === "Tab") {
      if (bounds.rows === 0 || bounds.cols === 0) return
      const flat = cell.row * bounds.cols + cell.col + (event.shiftKey ? -1 : 1)
      // Let the browser move focus out of the grid at the edges.
      if (flat < 0 || flat >= bounds.rows * bounds.cols) return
      event.preventDefault()
      const focus = { row: Math.floor(flat / bounds.cols), col: flat % bounds.cols }
      applyMove({ anchor: focus, focus })
      return
    }

    if ((key === "F10" && event.shiftKey) || key === "ContextMenu") {
      event.preventDefault()
      const rect = event.currentTarget.getBoundingClientRect()
      onContextMenu({
        x: rect.left + 16,
        y: rect.top + 12,
        target: { kind: "cell", cell },
      })
      return
    }

    const delta: Cell | null =
      key === "ArrowUp"
        ? { row: -1, col: 0 }
        : key === "ArrowDown"
          ? { row: 1, col: 0 }
          : key === "ArrowLeft"
            ? { row: 0, col: -1 }
            : key === "ArrowRight"
              ? { row: 0, col: 1 }
              : key === "PageUp"
                ? { row: -10, col: 0 }
                : key === "PageDown"
                  ? { row: 10, col: 0 }
                  : null

    if (delta === null) return
    event.preventDefault()
    applyMove(moveFocus(base, delta, bounds, event.shiftKey))
  }

  const handleCellMouseDown = (event: ReactMouseEvent<HTMLTableCellElement>, cell: Cell) => {
    if (event.button !== 0) return
    event.preventDefault()
    setActive(cell)
    focusCell(cell)
    onSelectionChange(
      event.shiftKey && selection !== null
        ? { anchor: selection.anchor, focus: cell }
        : { anchor: cell, focus: cell },
    )
    setDragging(true)
  }

  const handleCellMouseEnter = (cell: Cell) => {
    if (!dragging) return
    onSelectionChange({ anchor: selection?.anchor ?? cell, focus: cell })
  }

  const handleRowMouseDown = (event: ReactMouseEvent<HTMLTableCellElement>, row: number) => {
    if (event.button !== 0) return
    event.preventDefault()
    const anchorRow = selection?.anchor.row ?? row
    onSelectionChange(
      event.shiftKey
        ? {
            anchor: { row: anchorRow, col: 0 },
            focus: { row, col: Math.max(bounds.cols - 1, 0) },
          }
        : selectRow(row, bounds.cols),
    )
  }

  const handleCellContextMenu = (event: ReactMouseEvent<HTMLTableCellElement>, cell: Cell) => {
    event.preventDefault()
    if (!isCellSelected(selection, cell)) onSelectionChange({ anchor: cell, focus: cell })
    setActive(cell)
    focusCell(cell)
    onContextMenu({ x: event.clientX, y: event.clientY, target: { kind: "cell", cell } })
  }

  const handleRowContextMenu = (event: ReactMouseEvent<HTMLTableCellElement>, row: number) => {
    event.preventDefault()
    onSelectionChange(selectRow(row, bounds.cols))
    onContextMenu({ x: event.clientX, y: event.clientY, target: { kind: "row", row } })
  }

  const handleColumnContextMenu = (event: ReactMouseEvent<HTMLTableCellElement>, col: number) => {
    event.preventDefault()
    onSelectionChange(selectColumn(col, bounds.rows))
    onContextMenu({ x: event.clientX, y: event.clientY, target: { kind: "column", col } })
  }

  if (table.columns.length === 0) {
    return <p className="empty">La consulta no devolvió columnas.</p>
  }

  return (
    <div className="table-scroll">
      <table ref={tableRef} className="data-grid" aria-label="Resultados de la consulta">
        <thead>
          <tr>
            <th className="row-number" />
            {table.columns.map((column, columnIndex) => (
              <th
                key={`${column.name}-${columnIndex}`}
                title={column.type}
                onContextMenu={(event) => handleColumnContextMenu(event, columnIndex)}
              >
                <button
                  type="button"
                  className={selectedColumn === columnIndex ? "th-button active" : "th-button"}
                  onClick={() => onColumnProfile(columnIndex)}
                >
                  <span>{column.name}</span>
                  <small>{column.type}</small>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.length === 0 ? (
            <tr>
              <td className="empty-cell" colSpan={table.columns.length + 1}>
                La consulta no devolvió filas.
              </td>
            </tr>
          ) : null}
          {table.rows.map((row, rowIndex) => (
            <tr key={`row-${rowIndex}`}>
              <td
                className={
                  rect !== null && rowIndex >= rect.top && rowIndex <= rect.bottom
                    ? "row-number selected"
                    : "row-number"
                }
                onMouseDown={(event) => handleRowMouseDown(event, rowIndex)}
                onContextMenu={(event) => handleRowContextMenu(event, rowIndex)}
                aria-hidden="true"
              >
                {rowIndex + 1}
              </td>
              {row.map((cell, cellIndex) => {
                const target = { row: rowIndex, col: cellIndex }
                const selected = isCellSelected(selection, target)
                const isActive = active.row === rowIndex && active.col === cellIndex
                const classes = ["cell", selected ? "selected" : "", isActive ? "active" : ""]
                  .filter(Boolean)
                  .join(" ")

                return (
                  <td
                    key={`${rowIndex}-${cellIndex}`}
                    data-cell={`${rowIndex}-${cellIndex}`}
                    tabIndex={isActive ? 0 : -1}
                    className={classes}
                    title={cell}
                    onFocus={() => setActive(target)}
                    onKeyDown={(event) => handleKeyDown(event, target)}
                    onMouseDown={(event) => handleCellMouseDown(event, target)}
                    onMouseEnter={() => handleCellMouseEnter(target)}
                    onContextMenu={(event) => handleCellContextMenu(event, target)}
                  >
                    {cell}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
