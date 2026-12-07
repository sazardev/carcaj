import { useState } from "react"

import type { QueryTable } from "./arrow"

/**
 * State that resets when the underlying table changes.
 *
 * The table identity is stored with the value, so no effect is needed to
 * clear it when a new query result arrives.
 */
export function useTableState<T>(
  table: QueryTable,
): readonly [T | null, (value: T | null) => void] {
  const [state, setState] = useState<{ readonly table: QueryTable; readonly value: T } | null>(null)
  const value = state !== null && state.table === table ? state.value : null
  const setValue = (next: T | null) => {
    setState(next === null ? null : { table, value: next })
  }

  return [value, setValue] as const
}
