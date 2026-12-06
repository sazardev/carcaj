import { sql } from "@codemirror/lang-sql"
import { EditorView, keymap } from "@codemirror/view"
import CodeMirror from "@uiw/react-codemirror"
import { useEffect, useMemo, useRef } from "react"

import type { QueryTable } from "../lib/arrow"
import { carcajEditorTheme } from "../lib/editor-theme"
import { RUN_SHORTCUT_KEYS, RUN_SHORTCUT_LABELS } from "../lib/preferences"
import { usePreferences } from "../lib/preferences-context"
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
  readonly onSqlChange: (value: string) => void
  readonly onMaxRowsChange: (value: number) => void
  readonly onRun: () => void
}

export function QueryWorkspace({
  sql: queryText,
  maxRows,
  busy,
  disabled,
  result,
  error,
  onSqlChange,
  onMaxRowsChange,
  onRun,
}: Props) {
  const runnable = queryText.trim() !== "" && !busy && !disabled
  const { preferences } = usePreferences()
  const shortcut = preferences.runShortcut
  const runRef = useRef(onRun)
  const runnableRef = useRef(runnable)

  useEffect(() => {
    runRef.current = onRun
    runnableRef.current = runnable
  }, [onRun, runnable])

  const extensions = useMemo(
    () => [
      sql(),
      keymap.of([
        {
          key: RUN_SHORTCUT_KEYS[shortcut],
          run: () => {
            if (runnableRef.current) runRef.current()
            return true
          },
        },
      ]),
      EditorView.contentAttributes.of({ "aria-label": "Consulta SQL" }),
      ...(preferences.editorWrap ? [EditorView.lineWrapping] : []),
    ],
    [shortcut, preferences.editorWrap],
  )

  return (
    <main className="workspace">
      <section className="editor-panel">
        <div className="panel-head">
          <h2>Consulta SQL</h2>
          <span className="mono">DuckDB · Arrow IPC</span>
        </div>

        <CodeMirror
          value={queryText}
          onChange={onSqlChange}
          extensions={extensions}
          theme={carcajEditorTheme}
          basicSetup={{
            lineNumbers: false,
            foldGutter: false,
            highlightActiveLineGutter: false,
            autocompletion: false,
          }}
          minHeight="132px"
          maxHeight="340px"
          placeholder="SELECT * FROM ..."
        />

        <div className="editor-actions">
          <label className="inline-field">
            <span>Máx. filas</span>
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
          <span className="hint">{RUN_SHORTCUT_LABELS[shortcut]}</span>
          <button type="button" className="button primary" onClick={onRun} disabled={!runnable}>
            {busy ? "Ejecutando…" : "Ejecutar"}
          </button>
        </div>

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
            <p>Sin resultados todavía.</p>
            <p>Escribe SQL y pulsa Ejecutar. Los resultados viajan como Arrow IPC.</p>
          </div>
        ) : (
          <ResultView table={result} />
        )}
      </section>
    </main>
  )
}
