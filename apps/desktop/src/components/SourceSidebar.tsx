import { type FormEvent, useState } from "react"

import type { NewSource, SearchHit, Source } from "../lib/core"
import { formatKind } from "../lib/format"

const KINDS = [
  { value: "local_file", label: "Archivo local" },
  { value: "object_storage", label: "S3 / objeto" },
  { value: "relational_database", label: "Base relacional" },
  { value: "lakehouse", label: "Lakehouse" },
] as const

type Props = {
  readonly sources: readonly Source[]
  readonly hits: readonly SearchHit[] | null
  readonly search: string
  readonly busy: boolean
  readonly disabled: boolean
  readonly onSearch: (value: string) => void
  readonly onAdd: (source: NewSource) => void
  readonly onRemove: (id: string) => void
}

export function SourceSidebar({
  sources,
  hits,
  search,
  busy,
  disabled,
  onSearch,
  onAdd,
  onRemove,
}: Props) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState("")
  const [kind, setKind] = useState("local_file")
  const [location, setLocation] = useState("")
  const canSubmit = name.trim() !== "" && location.trim() !== ""

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit) return

    onAdd({ name: name.trim(), kind, location: location.trim() })
    setName("")
    setLocation("")
    setAdding(false)
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <h2>Fuentes</h2>
        <button
          type="button"
          className="button ghost small"
          onClick={() => setAdding((value) => !value)}
          disabled={disabled}
        >
          {adding ? "Cancelar" : "+ Fuente"}
        </button>
      </div>

      <div className="search">
        <input
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Buscar fuentes…"
          aria-label="Buscar fuentes"
        />
        {search !== "" ? (
          <button
            type="button"
            className="icon-button"
            onClick={() => onSearch("")}
            aria-label="Limpiar búsqueda"
          >
            ×
          </button>
        ) : null}
      </div>

      {adding ? (
        <form className="source-form" onSubmit={submit}>
          <label className="field">
            <span>Nombre</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="ventas"
            />
          </label>
          <label className="field">
            <span>Tipo</span>
            <select value={kind} onChange={(event) => setKind(event.target.value)}>
              {KINDS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Ubicación</span>
            <input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="/data/ventas.parquet"
            />
          </label>
          <button
            type="submit"
            className="button primary"
            disabled={disabled || busy || !canSubmit}
          >
            Registrar
          </button>
        </form>
      ) : null}

      <div className="source-scroll">
        {hits !== null ? (
          <>
            <p className="section-note">Resultados de búsqueda</p>
            {hits.length === 0 ? <p className="empty">Sin coincidencias.</p> : null}
            <ul className="source-list">
              {hits.map((hit) => (
                <li key={hit.sourceId} className="source-item">
                  <div className="source-head">
                    <span className="source-name">{hit.title}</span>
                    <span className="score">{hit.score.toFixed(2)}</span>
                  </div>
                  <p className="source-snippet">
                    {hit.snippet === "" ? "Sin coincidencia en el cuerpo" : hit.snippet}
                  </p>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            {sources.length === 0 ? <p className="empty">Aún no hay fuentes registradas.</p> : null}
            <ul className="source-list">
              {sources.map((source) => (
                <li key={source.id} className="source-item">
                  <div className="source-head">
                    <span className="source-name">{source.name}</span>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => onRemove(source.id)}
                      disabled={disabled || busy}
                      aria-label={`Eliminar ${source.name}`}
                    >
                      ×
                    </button>
                  </div>
                  <span className="source-kind">{formatKind(source.kind)}</span>
                  <code className="source-location">{source.location}</code>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  )
}
