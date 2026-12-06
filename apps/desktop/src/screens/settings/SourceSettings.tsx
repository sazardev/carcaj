import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"

import { listSources, type Source } from "../../lib/core"
import { errorMessage } from "../../lib/errors"
import { formatKind } from "../../lib/format"

export function SourceSettings() {
  const { sourceId } = useParams<{ sourceId: string }>()
  const [source, setSource] = useState<Source | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (sourceId === undefined) return

    let active = true

    listSources()
      .then((all) => {
        if (active) setSource(all.find((item) => item.id === sourceId) ?? null)
      })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason))
      })

    return () => {
      active = false
    }
  }, [sourceId])

  return (
    <section className="settings-section">
      <nav className="breadcrumbs" aria-label="Ruta">
        <Link to="/settings/sources">Fuentes</Link>
        <span>/</span>
        <span>{source?.name ?? sourceId ?? "desconocida"}</span>
      </nav>
      <h2>{source?.name ?? "Fuente"}</h2>

      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}
      {source === undefined && error === null ? <p className="empty">Cargando…</p> : null}
      {source === null ? <p className="empty">No existe una fuente con ese id.</p> : null}

      {source ? (
        <dl className="detail-grid">
          <dt>id</dt>
          <dd>{source.id}</dd>
          <dt>nombre</dt>
          <dd>{source.name}</dd>
          <dt>tipo</dt>
          <dd>{formatKind(source.kind)}</dd>
          <dt>ubicación</dt>
          <dd>{source.location}</dd>
        </dl>
      ) : null}
    </section>
  )
}
