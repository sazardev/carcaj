import type { Completion, CompletionContext, CompletionResult } from "@codemirror/autocomplete"

import type { QueryTable } from "./arrow"
import type { Source, TableSchema, Volume } from "./core"
import { formatKind } from "./format"

export type SqlCompletionData = {
  readonly sources: readonly Source[]
  readonly volumes: readonly Volume[]
  readonly table: QueryTable | null
  readonly schemas?: readonly TableSchema[]
}

/** Read-only SQL keywords; writing keywords are intentionally absent. */
const KEYWORDS: readonly string[] = [
  "AND",
  "AS",
  "ASC",
  "BETWEEN",
  "BY",
  "CASE",
  "DESC",
  "DESCRIBE",
  "DISTINCT",
  "ELSE",
  "END",
  "EXCEPT",
  "EXPLAIN",
  "FROM",
  "FULL",
  "GROUP",
  "HAVING",
  "ILIKE",
  "IN",
  "INNER",
  "INTERSECT",
  "IS",
  "JOIN",
  "LEFT",
  "LIKE",
  "LIMIT",
  "NOT",
  "NULL",
  "OFFSET",
  "ON",
  "OR",
  "ORDER",
  "OUTER",
  "PIVOT",
  "QUALIFY",
  "RIGHT",
  "SELECT",
  "SHOW",
  "SUMMARIZE",
  "TABLE",
  "THEN",
  "UNION",
  "UNPIVOT",
  "VALUES",
  "WHEN",
  "WHERE",
  "WITH",
]

type FunctionDef = {
  readonly label: string
  readonly detail: string
  readonly snippet: string
}

const FUNCTIONS: readonly FunctionDef[] = [
  { label: "read_parquet", detail: "Parquet", snippet: "read_parquet('')" },
  { label: "read_csv", detail: "CSV", snippet: "read_csv('')" },
  { label: "read_csv_auto", detail: "CSV", snippet: "read_csv_auto('')" },
  { label: "read_json", detail: "JSON", snippet: "read_json('')" },
  { label: "read_json_auto", detail: "JSON", snippet: "read_json_auto('')" },
  { label: "read_ndjson", detail: "JSONL", snippet: "read_ndjson('')" },
  { label: "parquet_scan", detail: "Parquet", snippet: "parquet_scan('')" },
  { label: "glob", detail: "Rutas", snippet: "glob('')" },
  { label: "count", detail: "Agregado", snippet: "count()" },
  { label: "sum", detail: "Agregado", snippet: "sum()" },
  { label: "avg", detail: "Agregado", snippet: "avg()" },
  { label: "min", detail: "Agregado", snippet: "min()" },
  { label: "max", detail: "Agregado", snippet: "max()" },
  { label: "coalesce", detail: "Función", snippet: "coalesce()" },
  { label: "round", detail: "Función", snippet: "round()" },
  { label: "cast", detail: "Función", snippet: "cast()" },
]

function snippetCompletion(definition: FunctionDef): Completion {
  const placeholder = definition.snippet.indexOf("''")
  const offset = placeholder === -1 ? definition.snippet.length : placeholder + 1

  return {
    label: definition.label,
    type: "function",
    detail: definition.detail,
    apply: (view, _completion, from, to) => {
      view.dispatch({
        changes: { from, to, insert: definition.snippet },
        selection: { anchor: from + offset },
      })
    },
  }
}

type SnippetDef = {
  readonly label: string
  readonly detail: string
  readonly template: string
}

const SNIPPETS: readonly SnippetDef[] = [
  { label: "select_from", detail: "SELECT … FROM", template: "SELECT $0\nFROM " },
  {
    label: "cte",
    detail: "WITH … SELECT",
    template: "WITH consulta AS (\n  $0\n)\nSELECT *\nFROM consulta",
  },
  { label: "join", detail: "JOIN … ON", template: "JOIN  ON " },
  { label: "group_by", detail: "GROUP BY … ORDER BY", template: "GROUP BY $0\nORDER BY " },
  { label: "where", detail: "WHERE …", template: "WHERE $0" },
  { label: "case", detail: "CASE WHEN …", template: "CASE\n  WHEN $0 THEN \n  ELSE \nEND" },
  {
    label: "window",
    detail: "row_number() OVER …",
    template: "row_number() OVER (PARTITION BY $0 ORDER BY )",
  },
  {
    label: "qualify_top",
    detail: "Top-N por grupo",
    template: "QUALIFY row_number() OVER (PARTITION BY $0 ORDER BY ) = 1",
  },
]

/** Splits a template on its `$0` cursor marker. */
export function snippetText(template: string): { insert: string; offset: number } {
  const marker = template.indexOf("$0")
  if (marker === -1) return { insert: template, offset: template.length }

  return { insert: template.slice(0, marker) + template.slice(marker + 2), offset: marker }
}

function templateCompletion(definition: SnippetDef): Completion {
  const { insert, offset } = snippetText(definition.template)

  return {
    label: definition.label,
    type: "keyword",
    detail: definition.detail,
    apply: (view, _completion, from, to) => {
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + offset },
      })
    },
  }
}

/** Keywords, functions, catalog sources and result columns. */
export function buildOptions(data: SqlCompletionData): Completion[] {
  const options: Completion[] = KEYWORDS.map((keyword) => ({
    label: keyword,
    type: "keyword",
  }))
  options.push(...FUNCTIONS.map(snippetCompletion))
  options.push(...SNIPPETS.map(templateCompletion))

  for (const source of data.sources) {
    options.push({
      label: source.name,
      type: "variable",
      detail: formatKind(source.kind),
      boost: 2,
      apply: /^\w+$/.test(source.name) ? source.name : `"${source.name.replaceAll('"', '""')}"`,
    })
  }
  for (const column of data.table?.columns ?? []) {
    options.push({
      label: column.name,
      type: "property",
      detail: column.type,
      boost: 1,
    })
  }
  const seen = new Set(options.map((option) => option.label))
  for (const schema of data.schemas ?? []) {
    for (const column of schema.columns) {
      const qualified = `${schema.name}.${column.name}`
      if (seen.has(qualified)) continue
      seen.add(qualified)
      options.push({ label: qualified, type: "property", detail: column.dataType })
      if (!seen.has(column.name)) {
        seen.add(column.name)
        options.push({
          label: column.name,
          type: "property",
          detail: `${schema.name} · ${column.dataType}`,
          boost: 1,
        })
      }
    }
  }

  return options
}

/** Paths that can appear in a string: mount points, source locations, folders. */
export function pathOptions(data: SqlCompletionData): Completion[] {
  const options = new Map<string, Completion>()
  const add = (value: string, detail: string) => {
    if (value.trim() === "" || options.has(value)) return
    options.set(value, { label: value, type: "text", detail })
  }

  for (const volume of data.volumes) {
    const mount = volume.mountPoint.endsWith("/") ? volume.mountPoint : `${volume.mountPoint}/`
    add(mount, volume.label ?? volume.kind)
  }
  for (const source of data.sources) {
    add(source.location, source.name)
    if (source.location.includes("://")) continue
    const parent = source.location.slice(0, source.location.lastIndexOf("/") + 1)
    if (parent !== "" && parent !== source.location) add(parent, "carpeta")
  }

  return [...options.values()]
}

/** String literal around the cursor, if any. */
export function detectStringPrefix(
  text: string,
  position: number,
): { from: number; prefix: string } | null {
  let inside = false
  let start = 0

  for (let index = 0; index < position; index += 1) {
    const character = text.charAt(index)
    if (character !== "'") continue
    if (inside && text.charAt(index - 1) === "\\") continue
    inside = !inside
    if (inside) start = index + 1
  }

  return inside ? { from: start, prefix: text.slice(start, position) } : null
}

/** CodeMirror completion source backed by the catalog and the last result. */
export function sqlCompletionSource(data: SqlCompletionData) {
  const base = buildOptions(data)
  const paths = pathOptions(data)

  return (context: CompletionContext): CompletionResult | null => {
    const text = context.state.doc.toString()
    const string = detectStringPrefix(text, context.pos)

    if (string !== null) {
      const prefix = string.prefix.toLowerCase()
      const options = paths.filter((option) => option.label.toLowerCase().startsWith(prefix))

      return options.length === 0 ? null : { from: string.from, options, validFor: /^[^']*$/ }
    }

    const word = context.matchBefore(/[\w.]+/)
    if (word === null || (word.from === word.to && !context.explicit)) return null

    const known = new Set(base.map((option) => option.label))
    const seen = new Set<string>()
    const documentOptions: Completion[] = []
    for (const match of text.matchAll(/[A-Za-z_][A-Za-z0-9_]*/g)) {
      const value = match[0]
      if (value.length < 2 || value === word.text || known.has(value) || seen.has(value)) {
        continue
      }
      seen.add(value)
      documentOptions.push({ label: value, type: "text", boost: -1 })
    }

    return {
      from: word.from,
      options: [...base, ...documentOptions],
      validFor: /^[\w.]*$/,
    }
  }
}
