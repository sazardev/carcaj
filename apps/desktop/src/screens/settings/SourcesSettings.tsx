import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { listSources, type Source } from "../../lib/core"
import { errorMessage } from "../../lib/errors"
import { formatKind } from "../../lib/format"

export function SourcesSettings() {
  const [sources, setSources] = useState<readonly Source[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    listSources()
      .then((loaded) => {
        if (active) setSources(loaded)
      })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason))
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <section className="settings-section">
      <h2>Fuentes</h2>
      <p className="settings-lede">
        Cada fuente tiene su propia ruta: <code>#/settings/sources/&lt;id&gt;</code>.
      </p>

      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}
      {sources === null && error === null ? <p className="empty">Cargando…</p> : null}
      {sources !== null && sources.length === 0 ? (
        <p className="empty">No hay fuentes registradas.</p>
      ) : null}

      {sources !== null ? (
        <ul className="settings-list">
          {sources.map((source) => (
            <li key={source.id}>
              <Link className="settings-source-link" to={`/settings/sources/${source.id}`}>
                <span>{source.name}</span>
                <span className="source-meta">{formatKind(source.kind)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
