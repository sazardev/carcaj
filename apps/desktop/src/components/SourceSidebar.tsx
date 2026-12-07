import { type FormEvent, useEffect, useRef, useState } from "react"

import type { NewSource, SearchHit, Source, Volume } from "../lib/core"
import { formatBytes, formatKind } from "../lib/format"
import { PLATFORM } from "../lib/platform"
import { usePreferences } from "../lib/preferences-context"
import { matchesShortcut } from "../lib/shortcuts"

const KINDS = [
  { value: "local_file", label: "Archivo local" },
  { value: "object_storage", label: "S3 / objeto" },
  { value: "relational_database", label: "Base relacional" },
  { value: "lakehouse", label: "Lakehouse" },
] as const

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  )
}

type Props = {
  readonly sources: readonly Source[]
  readonly hits: readonly SearchHit[] | null
  readonly search: string
  readonly busy: boolean
  readonly disabled: boolean
  readonly error: string | null
  readonly volumes: readonly Volume[]
  readonly onSearch: (value: string) => void
  readonly onAdd: (source: NewSource) => Promise<boolean>
  readonly onRemove: (id: string) => void
}

export function SourceSidebar({
  sources,
  hits,
  search,
  busy,
  disabled,
  error,
  volumes,
  onSearch,
  onAdd,
  onRemove,
}: Props) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState("")
  const [kind, setKind] = useState("local_file")
  const [location, setLocation] = useState("")
  const [volumeId, setVolumeId] = useState("")
  const [pendingRemove, setPendingRemove] = useState<string | null>(null)
  const canSubmit = name.trim() !== "" && location.trim() !== ""
  const searchRef = useRef<HTMLInputElement>(null)
  const { preferences } = usePreferences()
  const focusSearchBinding = preferences.keybindings.focusSearch

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!matchesShortcut(focusSearchBinding, event, PLATFORM)) return
      if (isTypingTarget(event.target)) return

      event.preventDefault()
      searchRef.current?.focus()
    }

    window.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [focusSearchBinding])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit) return

    const created = await onAdd({ name: name.trim(), kind, location: location.trim() })
    if (!created) return

    setName("")
    setLocation("")
    setVolumeId("")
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
          ref={searchRef}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Buscar fuentes…"
          aria-label="Buscar fuentes"
          disabled={disabled}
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

      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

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
              onChange={(event) => {
                setLocation(event.target.value)
                setVolumeId("")
              }}
              placeholder="/data/ventas.parquet"
            />
          </label>
          {volumes.length > 0 ? (
            <label className="field">
              <span>Volumen</span>
              <select
                value={volumeId}
                onChange={(event) => {
                  const volume = volumes.find((entry) => entry.id === event.target.value)
                  setVolumeId(event.target.value)
                  if (volume) setLocation(volume.mountPoint)
                }}
              >
                <option value="">Elegir…</option>
                {volumes.map((volume) => (
                  <option key={volume.id} value={volume.id}>
                    {volume.label ?? volume.mountPoint} · {formatBytes(volume.availableBytes)}{" "}
                    libres
                  </option>
                ))}
              </select>
            </label>
          ) : null}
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
        ) : (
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
        )}
      </div>
    </aside>
  )
}
