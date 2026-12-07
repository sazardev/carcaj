import { useState } from "react"

import type { Source } from "../../lib/core"
import { formatKind } from "../../lib/format"

type Props = {
  readonly sources: readonly Source[]
  readonly busy: boolean
  readonly disabled: boolean
  readonly onRemove: (id: string) => void
}

/** Registered sources, with inline confirmation before removing one. */
export function SourceList({ sources, busy, disabled, onRemove }: Props) {
  const [pendingRemove, setPendingRemove] = useState<string | null>(null)

  return (
    <>
      {sources.length === 0 ? <p className="empty">Aún no hay fuentes registradas.</p> : null}
      <ul className="source-list">
        {sources.map((source) => (
          <li key={source.id} className="source-item">
            <div className="source-head">
              <span className="source-name" title={source.name}>
                {source.name}
              </span>
              {pendingRemove === source.id ? (
                <span className="source-confirm">
                  <button
                    type="button"
                    className="button danger small"
                    onClick={() => {
                      setPendingRemove(null)
                      onRemove(source.id)
                    }}
                  >
                    Eliminar
                  </button>
                  <button
                    type="button"
                    className="button ghost small"
                    onClick={() => setPendingRemove(null)}
                  >
                    Cancelar
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setPendingRemove(source.id)}
                  disabled={disabled || busy}
                  aria-label={`Eliminar ${source.name}`}
                >
                  ×
                </button>
              )}
            </div>
            <span className="source-kind">{formatKind(source.kind)}</span>
            <code className="source-location" title={source.location}>
              {source.location}
            </code>
          </li>
        ))}
      </ul>
    </>
  )
}
