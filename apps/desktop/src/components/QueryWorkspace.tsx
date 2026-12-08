import { useState } from "react"

import type { QueryTable } from "../lib/arrow"
import type { Source, Volume } from "../lib/core"
import { effectiveSql, runsSelection } from "../lib/sql-selection"
import type { TabSummary } from "../lib/tabs"
import { useQueryHistory } from "../lib/use-query-history"
import { useTranslation } from "../lib/use-translation"
import { SqlEditor } from "./editor/SqlEditor"
import { QueryHistoryPanel } from "./QueryHistoryPanel"
import { QueryTabs } from "./QueryTabs"
import { ResultView } from "./ResultView"

const MAX_ROWS_OPTIONS = [100, 500, 1000, 5000] as const

const EXAMPLES = [
  "SELECT 42 AS answer, 'carcaj' AS name",
  "SELECT * FROM range(100) AS t(i)",
] as const

type Props = {
  readonly sql: string
  readonly maxRows: number
  readonly busy: boolean
  readonly disabled: boolean
  readonly result: QueryTable | null
  readonly error: string | null
  readonly sources: readonly Source[]
  readonly volumes: readonly Volume[]
  readonly onSqlChange: (value: string) => void
  readonly onMaxRowsChange: (value: number) => void
  readonly onRun: (sql: string) => void
  readonly onCancel: () => void
  readonly onLoadMore: () => void
  readonly canLoadMore: boolean
  readonly onExplain: () => void
  readonly canExplain: boolean
  readonly onSaveWorkspace: () => void
  readonly onOpenWorkspace: (file: File) => void
  readonly tabs: readonly TabSummary[]
  readonly activeTabId: number
  readonly onSelectTab: (id: number) => void
  readonly onNewTab: () => void
  readonly onCloseTab: (id: number) => void
}

export function QueryWorkspace({
  sql: queryText,
  maxRows,
  busy,
  disabled,
  result,
  error,
  sources,
  volumes,
  onSqlChange,
  onMaxRowsChange,
  onRun,
  onCancel,
  onLoadMore,
  canLoadMore,
  onExplain,
  canExplain,
  onSaveWorkspace,
  onOpenWorkspace,
  tabs,
  activeTabId,
  onSelectTab,
  onNewTab,
  onCloseTab,
}: Props) {
  const history = useQueryHistory()
  const { t } = useTranslation()
  const [selection, setSelection] = useState<string | null>(null)
  const runnable = queryText.trim() !== "" && !busy && !disabled
  const run = () => {
    const sql = effectiveSql(queryText, selection)
    history.remember(sql)
    onRun(sql)
  }

  return (
    <main className="workspace">
      <section className="editor-panel">
        <div className="panel-head">
          <QueryTabs
            tabs={tabs}
            activeId={activeTabId}
            onSelect={onSelectTab}
            onNew={onNewTab}
            onClose={onCloseTab}
          />
          <div className="panel-actions">
            <button type="button" className="chip-button" onClick={onSaveWorkspace}>
              {t("query.saveWorkspace")}
            </button>
            <label className="chip-button">
              {t("query.openWorkspace")}
              <input
                type="file"
                accept=".carcaj,application/json"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) onOpenWorkspace(file)
                  event.target.value = ""
                }}
              />
            </label>
          </div>
        </div>

        <SqlEditor
          value={queryText}
          onChange={onSqlChange}
          onRun={run}
          onSelectionChange={setSelection}
          runnable={runnable}
          table={result}
          sources={sources}
          volumes={volumes}
        />

        <div className="editor-actions">
          <label className="inline-field">
            <span>{t("query.maxRows")}</span>
            <select
              value={maxRows}
              onChange={(event) => onMaxRowsChange(Number(event.target.value))}
            >
              {MAX_ROWS_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="button primary" onClick={run} disabled={!runnable}>
            {busy ? t("query.running") : t("query.run")}
          </button>
          <button
            type="button"
            className="button ghost small"
            onClick={onExplain}
            disabled={!runnable || !canExplain}
          >
            {t("query.plan")}
          </button>
          {busy ? (
            <button type="button" className="button ghost" onClick={onCancel}>
              {t("query.cancel")}
            </button>
          ) : null}
          {runsSelection(selection) ? (
            <span className="notice" role="status">
              {t("query.runSelection")}
            </span>
          ) : null}
        </div>

        <QueryHistoryPanel
          history={history.history}
          favorites={history.favorites}
          onPick={onSqlChange}
          onToggleFavorite={history.toggleFavorite}
          onRemoveFavorite={history.removeFavorite}
          onClearHistory={history.clearHistory}
        />

        <div className="examples">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="chip-button"
              onClick={() => onSqlChange(example)}
            >
              {example}
            </button>
          ))}
        </div>
      </section>

      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      <section className="result-panel">
        {result === null ? (
          <div className="empty-state">
            <p>{t("query.empty")}</p>
            <p>{t("query.emptyHint")}</p>
          </div>
        ) : (
          <ResultView table={result} canLoadMore={canLoadMore} onLoadMore={onLoadMore} />
        )}
      </section>
    </main>
  )
}
