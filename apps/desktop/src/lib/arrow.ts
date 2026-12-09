import { tableFromIPC } from "apache-arrow"

export type ColumnInfo = {
  readonly name: string
  readonly type: string
}

export type QueryTable = {
  readonly columns: readonly ColumnInfo[]
  readonly rows: readonly (readonly string[])[]
  readonly totalRows: number
  readonly truncated: boolean
  /** Original Arrow IPC bytes when the table came from the core. */
  readonly ipc?: Uint8Array
}

/** Extra rows decoded but not rendered, to keep React fast. */
export const MAX_RENDER_ROWS = 1000

/** Metadata keys of the Arrow IPC contract with the core. */
export const IPC_METADATA = {
  contractVersion: "carcaj.contract_version",
  rowCount: "carcaj.row_count",
  truncated: "carcaj.truncated",
} as const

/**
 * Decodes the Arrow IPC stream produced by the core.
 *
 * The core stores `carcaj.truncated` in the schema metadata, so the UI can tell
 * a row-limited result from a complete one without a second channel.
 */
export function decodeQuery(input: ArrayBuffer | Uint8Array): QueryTable {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const table = tableFromIPC(bytes)
  const fields = table.schema.fields
  const vectors = fields.map((_, index) => table.getChildAt(index))
  const renderRows = Math.min(table.numRows, MAX_RENDER_ROWS)
  const rows: string[][] = []

  for (let row = 0; row < renderRows; row += 1) {
    rows.push(vectors.map((vector) => formatCell(vector?.get(row))))
  }

  return {
    columns: fields.map((field) => ({ name: field.name, type: String(field.type) })),
    rows,
    totalRows: table.numRows,
    truncated: readMetadata(table.schema.metadata, IPC_METADATA.truncated) === "true",
    ipc: bytes,
  }
}

function readMetadata(metadata: unknown, key: string): string | undefined {
  if (metadata instanceof Map) {
    const value: unknown = metadata.get(key)
    return typeof value === "string" ? value : undefined
  }
  if (typeof metadata === "object" && metadata !== null) {
    const value = (metadata as Record<string, unknown>)[key]
    return typeof value === "string" ? value : undefined
  }

  return undefined
}

/** Appends one page to a result, keeping the render cap and the latest totals. */
export function mergeQueryTables(first: QueryTable, next: QueryTable): QueryTable {
  return {
    columns: next.columns.length > 0 ? next.columns : first.columns,
    rows: [...first.rows, ...next.rows].slice(0, MAX_RENDER_ROWS),
    totalRows: next.totalRows,
    truncated: next.truncated,
  }
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return "∅"
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "bigint") return value.toString()
  if (typeof value === "object") {
    try {
      return JSON.stringify(value) ?? String(value)
    } catch {
      return String(value)
    }
  }

  return String(value)
}
