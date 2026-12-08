import { useState } from "react"

import type { FavoriteQuery, QueryHistoryEntry } from "../lib/query-history"
import { useTranslation } from "../lib/use-translation"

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
  const { t } = useTranslation()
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
          {t("history.title")} · {history.length}
        </button>
        <button
          type="button"
          className="chip-button"
          aria-expanded={tab === "favorites"}
          onClick={() => {
            toggleTab("favorites")
          }}
        >
          {t("history.favorites")} · {favorites.length}
        </button>
        {tab === "history" && history.length > 0 ? (
          <button
            type="button"
            className="chip-button"
            onClick={() => {
              onClearHistory()
            }}
          >
            {t("history.clear")}
          </button>
        ) : null}
      </div>

      {tab !== null ? (
        entries.length === 0 ? (
          <p className="query-history-empty">
            {tab === "history" ? t("history.empty") : t("history.favoritesEmpty")}
          </p>
        ) : (
          <ul
            className="query-history-list"
            aria-label={tab === "history" ? t("history.title") : t("history.favorites")}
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
                    aria-label={t("history.saveFavorite")}
                    title={t("history.saveFavorite")}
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
                    aria-label={t("history.removeFavorite")}
                    title={t("history.removeFavorite")}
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
