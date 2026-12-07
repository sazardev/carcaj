import { autocompletion } from "@codemirror/autocomplete"
import { sql } from "@codemirror/lang-sql"
import { EditorView, keymap } from "@codemirror/view"
import CodeMirror from "@uiw/react-codemirror"
import { useEffect, useMemo, useRef } from "react"

import type { QueryTable } from "../lib/arrow"
import type { Source, Volume } from "../lib/core"
import { carcajEditorTheme } from "../lib/editor-theme"
import { usePreferences } from "../lib/preferences-context"
import { parseShortcut, type ShortcutModifier } from "../lib/shortcuts"
import { sqlCompletionSource } from "../lib/sql-completion"
import { ResultView } from "./ResultView"

const MAX_ROWS_OPTIONS = [100, 500, 1000, 5000] as const

const EXAMPLES = [
  "SELECT 42 AS answer, 'carcaj' AS name",
  "SELECT * FROM range(100) AS t(i)",
] as const

const CODEMIRROR_MODIFIERS: Record<ShortcutModifier, string> = {
  mod: "Mod",
  ctrl: "Ctrl",
  alt: "Alt",
  shift: "Shift",
}

const CODEMIRROR_KEYS: Record<string, string> = {
  enter: "Enter",
  escape: "Escape",
  tab: "Tab",
  space: "Space",
  backspace: "Backspace",
  delete: "Delete",
  insert: "Insert",
  home: "Home",
  end: "End",
  pageup: "PageUp",
  pagedown: "PageDown",
  arrowup: "ArrowUp",
  arrowdown: "ArrowDown",
  arrowleft: "ArrowLeft",
  arrowright: "ArrowRight",
}

/** Translates a stored binding into a CodeMirror key name. */
function toCodeMirrorKey(binding: string): string | null {
  const parsed = parseShortcut(binding)
  if (parsed === null) return null

  const key =
    CODEMIRROR_KEYS[parsed.key] ?? (parsed.key.length === 1 ? parsed.key : parsed.key.toUpperCase())

  return [...parsed.modifiers.map((modifier) => CODEMIRROR_MODIFIERS[modifier]), key].join("-")
}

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
  readonly onRun: () => void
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
}: Props) {
  const runnable = queryText.trim() !== "" && !busy && !disabled
  const { preferences } = usePreferences()
  const runBinding = preferences.keybindings.runQuery
  const runKey = toCodeMirrorKey(runBinding)
  const runRef = useRef(onRun)
  const runnableRef = useRef(runnable)

  useEffect(() => {
    runRef.current = onRun
    runnableRef.current = runnable
  }, [onRun, runnable])

  const completion = useMemo(
    () =>
      autocompletion({
        override: [sqlCompletionSource({ sources, volumes, table: result })],
        activateOnTyping: true,
        maxRenderedOptions: 40,
      }),
    [sources, volumes, result],
  )

  const extensions = useMemo(
    () => [
      sql(),
      completion,
      keymap.of(
        runKey === null
          ? []
          : [
              {
                key: runKey,
                run: () => {
                  if (runnableRef.current) runRef.current()
                  return true
                },
              },
            ],
      ),
      EditorView.contentAttributes.of({ "aria-label": "Consulta SQL" }),
      ...(preferences.editorWrap ? [EditorView.lineWrapping] : []),
    ],
    [runKey, preferences.editorWrap, completion],
  )

  return (
    <main className="workspace">
      <section className="editor-panel">
        <div className="panel-head">
          <h2>Consulta SQL</h2>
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
