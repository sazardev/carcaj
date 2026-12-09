import { useMemo } from "react"

import type { QueryTable } from "../lib/arrow"
import { formatNumber } from "../lib/chart-data"
import { profileColumn } from "../lib/chart-profile"
import { useTranslation } from "../lib/use-translation"

type Props = {
  readonly table: QueryTable
  readonly columnIndex: number
  readonly onClose: () => void
}

export function ColumnProfilePanel({ table, columnIndex, onClose }: Props) {
  const { t } = useTranslation()
  const profile = useMemo(() => profileColumn(table, columnIndex), [table, columnIndex])
  const topMax = Math.max(1, ...profile.top.map((item) => item.count))
  const binMax = Math.max(1, ...profile.histogram.map((bin) => bin.count))

  return (
    <aside className="column-profile" aria-label={t("profile.title", { name: profile.name })}>
      <header className="profile-head">
        <div>
          <span className="profile-name">{profile.name}</span>
          <span className="profile-type">{profile.type}</span>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label={t("profile.close")}
        >
          ×
        </button>
      </header>

      <dl className="profile-stats">
        <div>
          <dt>{t("profile.rows")}</dt>
          <dd>{profile.total}</dd>
        </div>
        <div>
          <dt>{t("profile.present")}</dt>
          <dd>{profile.present}</dd>
        </div>
        <div>
          <dt>{t("profile.nulls")}</dt>
          <dd>{profile.missing}</dd>
        </div>
        <div>
          <dt>{t("profile.distinct")}</dt>
          <dd>{profile.distinct}</dd>
        </div>
        {profile.kind === "numeric" ? (
          <>
            <div>
              <dt>{t("profile.min")}</dt>
              <dd>{profile.min === null ? "∅" : formatNumber(profile.min)}</dd>
            </div>
            <div>
              <dt>{t("profile.max")}</dt>
              <dd>{profile.max === null ? "∅" : formatNumber(profile.max)}</dd>
            </div>
            <div>
              <dt>{t("profile.mean")}</dt>
              <dd>{profile.mean === null ? "∅" : formatNumber(profile.mean)}</dd>
            </div>
          </>
        ) : null}
      </dl>

      {profile.top.length > 0 ? (
        <div className="profile-block">
          <h4>{t("profile.top")}</h4>
          <ul className="profile-values">
            {profile.top.map((item) => (
              <li key={item.value}>
                <span
                  className="profile-bar"
                  style={{ width: `${(item.count / topMax) * 100}%` }}
                />
                <span className="profile-value" title={item.value}>
                  {item.value}
                </span>
                <span className="profile-count">{item.count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {profile.histogram.length > 0 ? (
        <div className="profile-block">
          <h4>{t("profile.distribution")}</h4>
          <div
            className="mini-histogram"
            role="img"
            aria-label={t("profile.distributionLabel", {
              name: profile.name,
              bins: profile.histogram.length,
            })}
          >
            {profile.histogram.map((bin) => (
              <span
                key={`${bin.start}-${bin.end}`}
                style={{ height: `${Math.max(4, (bin.count / binMax) * 100)}%` }}
                title={`${formatNumber(bin.start)} – ${formatNumber(bin.end)}: ${bin.count}`}
              />
            ))}
          </div>
        </div>
      ) : null}
    </aside>
  )
}
