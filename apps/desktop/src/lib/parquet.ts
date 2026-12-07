import { type BasicType, type ColumnSource, parquetWriteBuffer } from "hyparquet-writer"

import type { QueryTable } from "./arrow"
import { cellNumber } from "./chart-data"

const NULL_CELL = "∅"

/** Maps an Arrow type name to the closest Parquet basic type. */
export function parquetType(arrowType: string): BasicType {
  const type = arrowType.toLowerCase()

  if (type.startsWith("bool")) return "BOOLEAN"
  if (type.startsWith("float16") || type.startsWith("float32")) return "FLOAT"
  if (type.startsWith("float64") || type.startsWith("decimal")) return "DOUBLE"
  if (/^uint(8|16|32)/.test(type) || /^int(8|16|32)/.test(type)) return "INT32"
  if (/^u?int64/.test(type)) return "INT64"

  return "STRING"
}

type ParquetValue = string | number | boolean | null

function cellValue(cell: string, type: BasicType): ParquetValue {
  if (cell === NULL_CELL) return null
  if (type === "BOOLEAN") return cell === "true" || cell === "1"
  if (type === "STRING") return cell

  return cellNumber(cell)
}

/** Converts decoded rows into typed Parquet columns. */
export function toParquetColumns(table: QueryTable): ColumnSource[] {
  return table.columns.map((column, index) => {
    const type = parquetType(column.type)
    const data: ParquetValue[] = table.rows.map((row) => cellValue(row[index] ?? NULL_CELL, type))

    return { name: column.name, type, data } as ColumnSource
  })
}

/** Serializes a result table as an Apache Parquet file. */
export function tableToParquet(table: QueryTable): Uint8Array {
  const buffer = parquetWriteBuffer({ columnData: toParquetColumns(table) })

  return new Uint8Array(buffer)
}
