import { useCallback, useState } from "react"

import {
  type FavoriteQuery,
  type QueryHistoryEntry,
  readFavorites,
  readHistory,
  recordHistory,
  toggleFavorite,
  writeFavorites,
  writeHistory,
} from "./query-history"

export type QueryHistory = {
  readonly history: readonly QueryHistoryEntry[]
  readonly favorites: readonly FavoriteQuery[]
  readonly remember: (sql: string) => void
  readonly clearHistory: () => void
  readonly toggleFavorite: (sql: string) => void
  readonly removeFavorite: (sql: string) => void
}

/** Persists executed queries and favorites in local storage. */
export function useQueryHistory(): QueryHistory {
  const [history, setHistory] = useState<QueryHistoryEntry[]>(readHistory)
  const [favorites, setFavorites] = useState<FavoriteQuery[]>(readFavorites)

  const remember = useCallback((sql: string) => {
    setHistory((current) => {
      const next = recordHistory(current, sql, Date.now())
      writeHistory(next)

      return next
    })
  }, [])

  const clearHistory = useCallback(() => {
    setHistory([])
    writeHistory([])
  }, [])

  const toggle = useCallback((sql: string) => {
    setFavorites((current) => {
      const next = toggleFavorite(current, sql, Date.now())
      writeFavorites(next)

      return next
    })
  }, [])

  const removeFavorite = useCallback((sql: string) => {
    setFavorites((current) => {
      const next = current.filter((favorite) => favorite.sql !== sql)
      writeFavorites(next)

      return next
    })
  }, [])

  return { history, favorites, remember, clearHistory, toggleFavorite: toggle, removeFavorite }
}
