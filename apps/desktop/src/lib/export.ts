import type { QueryTable } from "./arrow"
import { cellNumber } from "./chart-data"
import { type GridSelection, selectionRect } from "./grid-selection"

export type ExportFormat =
  | "tsv"
  | "csv"
  | "json"
  | "jsonl"
  | "markdown"
  | "txt"
  | "sql"
  | "arrow"
  | "parquet"

export type ExportFormatInfo = {
  readonly value: ExportFormat
  readonly label: string
  readonly extension: string
  readonly mime: string
  readonly copyable: boolean
}

export const EXPORT_FORMATS: readonly ExportFormatInfo[] = [
  {
    value: "tsv",
    label: "TSV",
    extension: "tsv",
    mime: "text/tab-separated-values",
    copyable: true,
  },
  { value: "csv", label: "CSV", extension: "csv", mime: "text/csv", copyable: true },
  { value: "json", label: "JSON", extension: "json", mime: "application/json", copyable: true },
  {
    value: "jsonl",
    label: "JSONL",
    extension: "jsonl",
    mime: "application/x-ndjson",
    copyable: true,
  },
  { value: "markdown", label: "Markdown", extension: "md", mime: "text/markdown", copyable: true },
  { value: "txt", label: "Texto", extension: "txt", mime: "text/plain", copyable: true },
  { value: "sql", label: "SQL", extension: "sql", mime: "application/sql", copyable: true },
  {
    value: "arrow",
    label: "Arrow IPC",
    extension: "arrow",
    mime: "application/vnd.apache.arrow.stream",
    copyable: false,
  },
  {
    value: "parquet",
    label: "Parquet",
    extension: "parquet",
    mime: "application/vnd.apache.parquet",
    copyable: false,
  },
]

export type ExportData = {
  readonly columns: readonly string[]
  readonly types: readonly string[]
  readonly rows: readonly (readonly string[])[]
}

export type SerializeOptions = {
  readonly header?: boolean
}

const NUMERIC_TYPE = /^(U?Int|Float|Decimal)/i
const NULL_CELL = "∅"

/** Extracts the selected rectangle (or the whole table) as exportable data. */
export function selectionData(table: QueryTable, selection: GridSelection | null): ExportData {
  if (selection === null) {
    return {
      columns: table.columns.map((column) => column.name),
      types: table.columns.map((column) => column.type),
      rows: table.rows,
    }
  }

  const rect = selectionRect(selection)
  const columns = table.columns.slice(rect.left, rect.right + 1)

  return {
    columns: columns.map((column) => column.name),
    types: columns.map((column) => column.type),
    rows: table.rows
      .slice(rect.top, rect.bottom + 1)
      .map((row) => row.slice(rect.left, rect.right + 1)),
  }
}

function jsonValue(cell: string, type: string): string | number | null {
  if (cell === NULL_CELL) return null
  if (NUMERIC_TYPE.test(type)) {
    const number = cellNumber(cell)
    if (number !== null) return number
  }

  return cell
}

function uniqueNames(columns: readonly string[]): string[] {
  const seen = new Map<string, number>()

  return columns.map((name) => {
    const count = seen.get(name) ?? 0
    seen.set(name, count + 1)

    return count === 0 ? name : `${name}_${count + 1}`
  })
}

function toObjects(data: ExportData): Record<string, string | number | null>[] {
  const names = uniqueNames(data.columns)

  return data.rows.map((row) => {
    const object: Record<string, string | number | null> = {}
    names.forEach((name, index) => {
      object[name] = jsonValue(row[index] ?? "", data.types[index] ?? "")
    })

    return object
  })
}

function escapeDelimited(value: string, delimiter: string): string {
  if (
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replaceAll('"', '""')}"`
  }

  return value
}

function delimited(data: ExportData, delimiter: string, header: boolean): string {
  const lines: string[] = []

  if (header) {
    lines.push(data.columns.map((column) => escapeDelimited(column, delimiter)).join(delimiter))
  }
  for (const row of data.rows) {
    lines.push(row.map((value) => escapeDelimited(value, delimiter)).join(delimiter))
  }

  return lines.join("\n")
}

function text(data: ExportData): string {
  const rows = [data.columns, ...data.rows]
  const widths = data.columns.map((_, index) =>
    Math.max(1, ...rows.map((row) => (row[index] ?? "").length)),
  )
  const line = (row: readonly string[]) =>
    row.map((value, index) => value.padEnd(widths[index] ?? 0)).join("  ")

  return [
    line(data.columns),
    widths.map((width) => "-".repeat(width)).join("  "),
    ...data.rows.map(line),
  ].join("\n")
}

function escapeMarkdown(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll("\n", "<br>")
}

function markdown(data: ExportData): string {
  return [
    `| ${data.columns.map(escapeMarkdown).join(" | ")} |`,
    `| ${data.columns.map(() => "---").join(" | ")} |`,
    ...data.rows.map((row) => `| ${row.map(escapeMarkdown).join(" | ")} |`),
  ].join("\n")
}

function quoteIdentifier(name: string): string {
  return `"${name.replaceAll('"', '""')}"`
}

function sqlValue(cell: string, type: string): string {
  if (cell === NULL_CELL) return "NULL"
  if (NUMERIC_TYPE.test(type)) {
    const number = cellNumber(cell)
    if (number !== null) return String(number)
  }

  return `'${cell.replaceAll("'", "''")}'`
}

function sql(data: ExportData): string {
  const columns = uniqueNames(data.columns).map(quoteIdentifier).join(", ")

  return data.rows
    .map(
      (row) =>
        `INSERT INTO resultado (${columns}) VALUES (${row
          .map((value, index) => sqlValue(value, data.types[index] ?? ""))
          .join(", ")});`,
    )
    .join("\n")
}

/** Serializes a result slice into a text format. */
export function serialize(
  data: ExportData,
  format: Exclude<ExportFormat, "arrow" | "parquet">,
  options: SerializeOptions = {},
): string {
  const header = options.header ?? true

  switch (format) {
    case "tsv":
      return delimited(data, "\t", header)
    case "csv":
      return delimited(data, ",", header)
    case "txt":
      return text(data)
    case "json":
      return JSON.stringify(toObjects(data), null, 2)
    case "jsonl":
      return toObjects(data)
        .map((object) => JSON.stringify(object))
        .join("\n")
    case "markdown":
      return markdown(data)
    case "sql":
      return sql(data)
  }
}

export function exportFileName(format: ExportFormat): string {
  const info = EXPORT_FORMATS.find((entry) => entry.value === format)
  const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "-")

  return `carcaj-${stamp}.${info?.extension ?? "txt"}`
}

function downloadBlob(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function downloadText(name: string, mime: string, content: string): void {
  downloadBlob(name, new Blob([content], { type: `${mime};charset=utf-8` }))
}

export function downloadBytes(name: string, mime: string, bytes: Uint8Array): void {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  downloadBlob(name, new Blob([copy], { type: mime }))
}

/** Copies text with a legacy fallback for webviews without the async clipboard. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard !== undefined) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Webviews may deny the async clipboard; fall through to execCommand.
  }

  const area = document.createElement("textarea")
  area.value = text
  area.setAttribute("readonly", "")
  area.style.position = "fixed"
  area.style.opacity = "0"
  document.body.append(area)
  area.select()
  const copied = document.execCommand("copy")
  area.remove()

  return copied
}
