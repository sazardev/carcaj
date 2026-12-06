import { useMemo } from "react"

import type { QueryTable } from "../lib/arrow"
import { formatNumber, profileColumn } from "../lib/chart-data"

type Props = {
  readonly table: QueryTable
  readonly columnIndex: number
  readonly onClose: () => void
}

export function ColumnProfilePanel({ table, columnIndex, onClose }: Props) {
  const profile = useMemo(() => profileColumn(table, columnIndex), [table, columnIndex])
  const topMax = Math.max(1, ...profile.top.map((item) => item.count))
  const binMax = Math.max(1, ...profile.histogram.map((bin) => bin.count))

  return (
    <aside className="column-profile" aria-label={`Perfil de ${profile.name}`}>
      <header className="profile-head">
        <div>
          <span className="profile-name">{profile.name}</span>
          <span className="profile-type">{profile.type}</span>
        </div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar perfil">
          ×
        </button>
      </header>

      <dl className="profile-stats">
        <div>
          <dt>Filas</dt>
          <dd>{profile.total}</dd>
        </div>
        <div>
          <dt>Presentes</dt>
          <dd>{profile.present}</dd>
        </div>
        <div>
          <dt>Nulos</dt>
          <dd>{profile.missing}</dd>
        </div>
        <div>
          <dt>Distintos</dt>
          <dd>{profile.distinct}</dd>
        </div>
        {profile.kind === "numeric" ? (
          <>
            <div>
              <dt>Mín</dt>
              <dd>{profile.min === null ? "∅" : formatNumber(profile.min)}</dd>
            </div>
            <div>
              <dt>Máx</dt>
              <dd>{profile.max === null ? "∅" : formatNumber(profile.max)}</dd>
            </div>
            <div>
              <dt>Media</dt>
              <dd>{profile.mean === null ? "∅" : formatNumber(profile.mean)}</dd>
            </div>
          </>
        ) : null}
      </dl>

      {profile.top.length > 0 ? (
        <div className="profile-block">
          <h4>Más frecuentes</h4>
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
          <h4>Distribución</h4>
          <div
            className="mini-histogram"
            role="img"
            aria-label={`Distribución de ${profile.name}: ${profile.histogram.length} intervalos`}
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

      <p className="profile-note">Sobre {table.rows.length} filas mostradas.</p>
    </aside>
  )
}
