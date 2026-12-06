import type { QueryTable } from "../lib/arrow"

type Props = {
  readonly table: QueryTable
  readonly selectedColumn: number | null
  readonly onColumnSelect: (index: number) => void
}

export function ResultTable({ table, selectedColumn, onColumnSelect }: Props) {
  if (table.columns.length === 0) {
    return <p className="empty">La consulta no devolvió columnas.</p>
  }

  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {table.columns.map((column, columnIndex) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: Arrow column names may repeat and the result is an immutable snapshot.
              <th key={`${column.name}-${columnIndex}`} title={column.type}>
                <button
                  type="button"
                  className={selectedColumn === columnIndex ? "th-button active" : "th-button"}
                  onClick={() => onColumnSelect(columnIndex)}
                >
                  <span>{column.name}</span>
                  <small>{column.type}</small>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows have no stable identity and the result is replaced wholesale.
            <tr key={`row-${rowIndex}`}>
              {row.map((cell, cellIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: cells are positional inside an immutable row.
                <td key={`${rowIndex}-${cellIndex}`} title={cell}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
