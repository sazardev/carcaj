import { autocompletion } from "@codemirror/autocomplete"
import { sql } from "@codemirror/lang-sql"
import { EditorView, keymap } from "@codemirror/view"
import CodeMirror from "@uiw/react-codemirror"
import { useEffect, useMemo, useRef, useState } from "react"

import type { QueryTable } from "../../lib/arrow"
import { describeSource, type Source, type TableSchema, type Volume } from "../../lib/core"
import { carcajEditorTheme } from "../../lib/editor-theme"
import { usePreferences } from "../../lib/preferences-context"
import { parseShortcut, type ShortcutModifier } from "../../lib/shortcuts"
import { sqlCompletionSource } from "../../lib/sql-completion"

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
  readonly value: string
  readonly onChange: (value: string) => void
  readonly onRun: () => void
  readonly onSelectionChange: (selection: string | null) => void
  readonly runnable: boolean
  readonly table: QueryTable | null
  readonly sources: readonly Source[]
  readonly volumes: readonly Volume[]
}

/** SQL editor: highlighting, configurable run key and catalog-aware completions. */
export function SqlEditor({
  value,
  onChange,
  onRun,
  onSelectionChange,
  runnable,
  table,
  sources,
  volumes,
}: Props) {
  const { preferences } = usePreferences()
  const runKey = toCodeMirrorKey(preferences.keybindings.runQuery)
  const runRef = useRef(onRun)
  const runnableRef = useRef(runnable)
  const selectionRef = useRef(onSelectionChange)
  const [schemas, setSchemas] = useState<readonly TableSchema[]>([])

  useEffect(() => {
    runRef.current = onRun
    runnableRef.current = runnable
    selectionRef.current = onSelectionChange
  }, [onRun, runnable, onSelectionChange])

  useEffect(() => {
    let active = true
    Promise.allSettled(sources.map((source) => describeSource(source.id))).then((results) => {
      if (!active) return
      setSchemas(results.flatMap((result) => (result.status === "fulfilled" ? result.value : [])))
    })

    return () => {
      active = false
    }
  }, [sources])

  const completion = useMemo(
    () =>
      autocompletion({
        override: [sqlCompletionSource({ sources, volumes, table, schemas })],
        activateOnTyping: true,
        maxRenderedOptions: 40,
      }),
    [sources, volumes, table, schemas],
  )

  const extensions = useMemo(
    () => [
      sql(),
      completion,
      EditorView.updateListener.of((update) => {
        if (!update.selectionSet && !update.docChanged) return
        const { from, to } = update.state.selection.main
        const text = from === to ? "" : update.state.sliceDoc(from, to)
        selectionRef.current(text === "" ? null : text)
      }),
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
    <CodeMirror
      value={value}
      onChange={onChange}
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
  )
}
