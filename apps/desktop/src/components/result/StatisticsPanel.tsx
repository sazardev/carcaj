// biome-ignore-all lint/suspicious/noArrayIndexKey: Arrow column names may repeat.
import { useMemo, useState } from "react"

import type { QueryTable } from "../../lib/arrow"
import { formatNumber } from "../../lib/chart-data"
import { copyText } from "../../lib/export"
import { type ColumnStatistics, summarizeColumns } from "../../lib/statistics"
import { useTranslation } from "../../lib/use-translation"

type Props = {
  readonly table: QueryTable
}

function number(value: number | null): string {
  return value === null ? "∅" : formatNumber(value)
}

function toCsv(summaries: readonly ColumnStatistics[]): string {
  const header = "column,type,count,nulls,distinct,min,q1,median,mean,q3,max,stddev"
  const rows = summaries.map((summary) =>
    [
      summary.name,
      summary.type,
      summary.count,
      summary.nulls,
      summary.distinct,
      summary.min,
      summary.q1,
      summary.median,
      summary.mean,
      summary.q3,
      summary.max,
      summary.stdDev,
    ]
      .map((value) => (value === null ? "" : String(value)))
      .join(","),
  )

  return [header, ...rows].join("\n")
}

/** Descriptive statistics for every column of the current result. */
export function StatisticsPanel({ table }: Props) {
  const { t } = useTranslation()
  const summaries = useMemo(() => summarizeColumns(table), [table])
  const [notice, setNotice] = useState<string | null>(null)

  const copy = async () => {
    const copied = await copyText(toCsv(summaries))
    setNotice(copied ? t("stats.copied") : t("stats.copyFailed"))
  }

  return (
    <div className="statistics">
      <div className="statistics-actions">
        <span className="mono">
          {t("stats.summary", { columns: summaries.length, rows: table.rows.length })}
        </span>
        <button
          type="button"
          className="button small"
          onClick={() => {
            void copy()
          }}
        >
          {t("stats.copyCsv")}
        </button>
        {notice !== null ? (
          <span className="notice" role="status">
            {notice}
          </span>
        ) : null}
      </div>

      {summaries.length === 0 ? (
        <p className="empty">{t("stats.empty")}</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {(
                  [
                    "stats.header.column",
                    "stats.header.type",
                    "stats.header.n",
                    "stats.header.nulls",
                    "stats.header.distinct",
                    "stats.header.min",
                    "stats.header.p25",
                    "stats.header.median",
                    "stats.header.mean",
                    "stats.header.p75",
                    "stats.header.max",
                    "stats.header.stddev",
                  ] as const
                ).map((key) => (
                  <th key={key}>{t(key)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summaries.map((summary, index) => (
                <tr key={`${summary.name}-${index}`}>
                  <td>{summary.name}</td>
                  <td>{summary.type}</td>
                  <td>{summary.count}</td>
                  <td>{summary.nulls}</td>
                  <td>{summary.distinct}</td>
                  <td>{number(summary.min)}</td>
                  <td>{number(summary.q1)}</td>
                  <td>{number(summary.median)}</td>
                  <td>{number(summary.mean)}</td>
                  <td>{number(summary.q3)}</td>
                  <td>{number(summary.max)}</td>
                  <td>{number(summary.stdDev)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
