import type { SearchHit } from "../../lib/core"

type Props = {
  readonly hits: readonly SearchHit[]
}

/** Full-text search hits over source metadata. */
export function SourceHits({ hits }: Props) {
  return (
    <>
      <p className="section-note">Resultados de búsqueda</p>
      {hits.length === 0 ? <p className="empty">Sin coincidencias.</p> : null}
      <ul className="source-list">
        {hits.map((hit) => (
          <li key={hit.sourceId} className="source-item">
            <div className="source-head">
              <span className="source-name" title={hit.title}>
                {hit.title}
              </span>
              <span className="score">{hit.score.toFixed(2)}</span>
            </div>
            <p className="source-snippet">
              {hit.snippet === "" ? "Sin coincidencia en el cuerpo" : hit.snippet}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
