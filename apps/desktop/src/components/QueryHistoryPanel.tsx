import { useState } from "react"

import type { FavoriteQuery, QueryHistoryEntry } from "../lib/query-history"

type Tab = "history" | "favorites"

type Props = {
  readonly history: readonly QueryHistoryEntry[]
  readonly favorites: readonly FavoriteQuery[]
  readonly onPick: (sql: string) => void
  readonly onToggleFavorite: (sql: string) => void
  readonly onRemoveFavorite: (sql: string) => void
  readonly onClearHistory: () => void
}

function preview(sql: string): string {
  const compact = sql.replace(/\s+/g, " ").trim()

  return compact.length > 72 ? `${compact.slice(0, 71)}…` : compact
}

/** Collapsible history and favorites of executed queries. */
export function QueryHistoryPanel({
  history,
  favorites,
  onPick,
  onToggleFavorite,
  onRemoveFavorite,
  onClearHistory,
}: Props) {
  const [tab, setTab] = useState<Tab | null>(null)
  const toggleTab = (next: Tab) => {
    setTab(tab === next ? null : next)
  }
  const entries: readonly (QueryHistoryEntry | FavoriteQuery)[] =
    tab === "history" ? history : tab === "favorites" ? favorites : []

  return (
    <div className="query-history">
      <div className="query-history-tabs">
        <button
          type="button"
          className="chip-button"
          aria-expanded={tab === "history"}
          onClick={() => {
            toggleTab("history")
          }}
        >
          Historial · {history.length}
        </button>
        <button
          type="button"
          className="chip-button"
          aria-expanded={tab === "favorites"}
          onClick={() => {
            toggleTab("favorites")
          }}
        >
          Favoritas · {favorites.length}
        </button>
        {tab === "history" && history.length > 0 ? (
          <button
            type="button"
            className="chip-button"
            onClick={() => {
              onClearHistory()
            }}
          >
            Limpiar
          </button>
        ) : null}
      </div>

      {tab !== null ? (
        entries.length === 0 ? (
          <p className="query-history-empty">
            {tab === "history"
              ? "Todavía no has ejecutado consultas."
              : "Guarda una consulta con la estrella."}
          </p>
        ) : (
          <ul
            className="query-history-list"
            aria-label={tab === "history" ? "Historial" : "Favoritas"}
          >
            {entries.map((entry) => (
              <li key={entry.sql}>
                <button
                  type="button"
                  className="query-history-entry"
                  title={entry.sql}
                  onClick={() => {
                    onPick(entry.sql)
                    setTab(null)
                  }}
                >
                  {preview(entry.sql)}
                </button>
                {tab === "history" ? (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Guardar como favorita"
                    title="Guardar como favorita"
                    onClick={() => {
                      onToggleFavorite(entry.sql)
                    }}
                  >
                    ☆
                  </button>
                ) : (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Quitar favorita"
                    title="Quitar favorita"
                    onClick={() => {
                      onRemoveFavorite(entry.sql)
                    }}
                  >
                    ★
                  </button>
                )}
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  )
}
