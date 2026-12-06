import { describe, expect, it } from "vitest"

import {
  clampCell,
  isCellSelected,
  moveFocus,
  selectAll,
  selectColumn,
  selectionRect,
  selectionSize,
  selectRow,
  targetSelection,
} from "./grid-selection"

const bounds = { rows: 10, cols: 4 }

describe("clampCell", () => {
  it("keeps cells inside the grid", () => {
    expect(clampCell({ row: -2, col: 9 }, bounds)).toEqual({ row: 0, col: 3 })
    expect(clampCell({ row: 4, col: 2 }, bounds)).toEqual({ row: 4, col: 2 })
  })

  it("tolerates empty grids", () => {
    expect(clampCell({ row: 3, col: 3 }, { rows: 0, cols: 0 })).toEqual({ row: 0, col: 0 })
  })
})

describe("selection rect", () => {
  it("normalizes backwards selections", () => {
    const selection = { anchor: { row: 3, col: 2 }, focus: { row: 1, col: 0 } }

    expect(selectionRect(selection)).toEqual({ top: 1, left: 0, bottom: 3, right: 2 })
    expect(selectionSize(selection)).toEqual({ rows: 3, cols: 3 })
  })

  it("tests membership", () => {
    const selection = { anchor: { row: 1, col: 1 }, focus: { row: 2, col: 2 } }

    expect(isCellSelected(selection, { row: 2, col: 1 })).toBe(true)
    expect(isCellSelected(selection, { row: 3, col: 1 })).toBe(false)
    expect(isCellSelected(null, { row: 0, col: 0 })).toBe(false)
  })
})

describe("moveFocus", () => {
  const selection = { anchor: { row: 0, col: 0 }, focus: { row: 0, col: 0 } }

  it("collapses on a plain move", () => {
    expect(moveFocus(selection, { row: 1, col: 2 }, bounds, false)).toEqual({
      anchor: { row: 1, col: 2 },
      focus: { row: 1, col: 2 },
    })
  })

  it("extends keeping the anchor", () => {
    expect(moveFocus(selection, { row: 1, col: 2 }, bounds, true)).toEqual({
      anchor: { row: 0, col: 0 },
      focus: { row: 1, col: 2 },
    })
  })

  it("clamps at the edges", () => {
    expect(moveFocus(selection, { row: -5, col: -5 }, bounds, false).focus).toEqual({
      row: 0,
      col: 0,
    })
    expect(moveFocus(selection, { row: 99, col: 99 }, bounds, false).focus).toEqual({
      row: 9,
      col: 3,
    })
  })
})

describe("bulk selections", () => {
  it("selects rows, columns and everything", () => {
    expect(selectRow(2, 4)).toEqual({
      anchor: { row: 2, col: 0 },
      focus: { row: 2, col: 3 },
    })
    expect(selectColumn(1, 10)).toEqual({
      anchor: { row: 0, col: 1 },
      focus: { row: 9, col: 1 },
    })
    expect(selectAll(bounds)).toEqual({
      anchor: { row: 0, col: 0 },
      focus: { row: 9, col: 3 },
    })
  })

  it("maps context targets to selections", () => {
    expect(targetSelection({ kind: "cell", cell: { row: 2, col: 1 } }, bounds)).toEqual({
      anchor: { row: 2, col: 1 },
      focus: { row: 2, col: 1 },
    })
    expect(targetSelection({ kind: "row", row: 3 }, bounds)).toEqual(selectRow(3, 4))
    expect(targetSelection({ kind: "column", col: 2 }, bounds)).toEqual(selectColumn(2, 10))
  })
})
