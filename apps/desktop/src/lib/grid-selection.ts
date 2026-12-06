export type Cell = {
  readonly row: number
  readonly col: number
}

export type GridSelection = {
  readonly anchor: Cell
  readonly focus: Cell
}

export type GridBounds = {
  readonly rows: number
  readonly cols: number
}

export type SelectionRect = {
  readonly top: number
  readonly left: number
  readonly bottom: number
  readonly right: number
}

/** What a context menu was opened on. */
export type GridTarget =
  | { readonly kind: "cell"; readonly cell: Cell }
  | { readonly kind: "row"; readonly row: number }
  | { readonly kind: "column"; readonly col: number }

/** Selection that a context-menu target represents. */
export function targetSelection(target: GridTarget, bounds: GridBounds): GridSelection {
  switch (target.kind) {
    case "cell":
      return { anchor: target.cell, focus: target.cell }
    case "row":
      return selectRow(target.row, bounds.cols)
    case "column":
      return selectColumn(target.col, bounds.rows)
  }
}

export function sameCell(left: Cell, right: Cell): boolean {
  return left.row === right.row && left.col === right.col
}

/** Clamps a cell into the grid, tolerating empty grids. */
export function clampCell(target: Cell, bounds: GridBounds): Cell {
  return {
    row: Math.min(Math.max(target.row, 0), Math.max(bounds.rows - 1, 0)),
    col: Math.min(Math.max(target.col, 0), Math.max(bounds.cols - 1, 0)),
  }
}

export function selectionRect(selection: GridSelection): SelectionRect {
  return {
    top: Math.min(selection.anchor.row, selection.focus.row),
    left: Math.min(selection.anchor.col, selection.focus.col),
    bottom: Math.max(selection.anchor.row, selection.focus.row),
    right: Math.max(selection.anchor.col, selection.focus.col),
  }
}

export function isCellSelected(selection: GridSelection | null, target: Cell): boolean {
  if (selection === null) return false

  const rect = selectionRect(selection)

  return (
    target.row >= rect.top &&
    target.row <= rect.bottom &&
    target.col >= rect.left &&
    target.col <= rect.right
  )
}

export function selectionSize(selection: GridSelection): { rows: number; cols: number } {
  const rect = selectionRect(selection)

  return { rows: rect.bottom - rect.top + 1, cols: rect.right - rect.left + 1 }
}

/** Moves the focus cell, collapsing the selection unless `extend` is set. */
export function moveFocus(
  selection: GridSelection,
  delta: Cell,
  bounds: GridBounds,
  extend: boolean,
): GridSelection {
  const focus = clampCell(
    { row: selection.focus.row + delta.row, col: selection.focus.col + delta.col },
    bounds,
  )

  return extend ? { anchor: selection.anchor, focus } : { anchor: focus, focus }
}

export function selectRow(row: number, cols: number): GridSelection {
  return { anchor: { row, col: 0 }, focus: { row, col: Math.max(cols - 1, 0) } }
}

export function selectColumn(col: number, rows: number): GridSelection {
  return { anchor: { row: 0, col }, focus: { row: Math.max(rows - 1, 0), col } }
}

export function selectAll(bounds: GridBounds): GridSelection {
  return {
    anchor: { row: 0, col: 0 },
    focus: { row: Math.max(bounds.rows - 1, 0), col: Math.max(bounds.cols - 1, 0) },
  }
}
