import { type FormEvent, useState } from "react"

import { type NewSource, testSource, type Volume } from "../../lib/core"
import { formatBytes } from "../../lib/format"

const KINDS = [
  { value: "local_file", label: "Archivo local" },
  { value: "object_storage", label: "S3 / objeto" },
  { value: "relational_database", label: "Base relacional" },
  { value: "lakehouse", label: "Lakehouse" },
] as const

type Props = {
  readonly volumes: readonly Volume[]
  readonly disabled: boolean
  readonly busy: boolean
  readonly onAdd: (source: NewSource) => Promise<boolean>
  readonly onCreated: () => void
}

/** Form to register a source, with a picker for mounted volumes. */
export function SourceForm({ volumes, disabled, busy, onAdd, onCreated }: Props) {
  const [name, setName] = useState("")
  const [kind, setKind] = useState("local_file")
  const [location, setLocation] = useState("")
  const [volumeId, setVolumeId] = useState("")
  const [testing, setTesting] = useState(false)
  const [probe, setProbe] = useState<{ ok: boolean; text: string } | null>(null)
  const canSubmit = name.trim() !== "" && location.trim() !== ""

  const probeSource = async () => {
    if (location.trim() === "") return
    setTesting(true)
    setProbe(null)
    try {
      const tables = await testSource({
        name: name.trim() || "prueba",
        kind,
        location: location.trim(),
      })
      const columns = tables.reduce((total, table) => total + table.columns.length, 0)
      setProbe({ ok: true, text: `${tables.length} tablas · ${columns} columnas` })
    } catch (reason) {
      setProbe({ ok: false, text: reason instanceof Error ? reason.message : String(reason) })
    } finally {
      setTesting(false)
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit) return

    const created = await onAdd({ name: name.trim(), kind, location: location.trim() })
    if (!created) return

    setName("")
    setLocation("")
    setVolumeId("")
    onCreated()
  }

  return (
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
                {volume.label ?? volume.mountPoint} · {formatBytes(volume.availableBytes)} libres
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="probe-row">
        <button
          type="button"
          className="button small"
          onClick={() => {
            void probeSource()
          }}
          disabled={disabled || testing || location.trim() === ""}
        >
          {testing ? "Probando…" : "Probar"}
        </button>
        {probe !== null ? (
          <span className={probe.ok ? "probe-ok" : "probe-error"} role="status">
            {probe.text}
          </span>
        ) : null}
      </div>
      <button type="submit" className="button primary" disabled={disabled || busy || !canSubmit}>
        Registrar
      </button>
    </form>
  )
}
