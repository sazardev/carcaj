import { useEffect, useState } from "react"

import { type CoreInfo, readCoreInfo } from "./lib/core"
import { formatSourceCount } from "./lib/format"

type StatusTone = "ok" | "warn" | "idle"

type Status = {
  readonly tone: StatusTone
  readonly title: string
  readonly detail: string
}

const PIPELINE = ["UI · Tauri/React", "Arrow IPC", "Core · Rust", "Fuentes"] as const

const STACK = [
  "Rust 2024",
  "Tauri 2",
  "React 19",
  "DuckDB",
  "Polars",
  "Tantivy",
  "SQLite",
  "Arrow IPC",
] as const

export function App() {
  const [info, setInfo] = useState<CoreInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    readCoreInfo()
      .then((snapshot) => {
        if (active) setInfo(snapshot)
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : String(reason))
      })

    return () => {
      active = false
    }
  }, [])

  const status = describeStatus(info, error)

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <Mark />
          <span className="brand-name">Carcaj</span>
        </div>
        <span className="badge">fundación · v0.1.0</span>
      </header>

      <main className="content">
        <section className="hero">
          <p className="eyebrow">Análisis de datos local-first</p>
          <h1>
            Muchas fuentes.
            <br />
            Una interfaz.
            <br />
            <em>Velocidad de flecha.</em>
          </h1>
          <p className="lede">
            Explora, consulta y busca datos sin moverlos de su origen: archivos, S3, bases
            relacionales e Iceberg/Delta.
          </p>
        </section>

        <div className="grid">
          <section className="panel" aria-labelledby="pipeline-title">
            <div className="panel-head">
              <h2 id="pipeline-title">Flujo del sistema</h2>
              <span className="mono">core ⇄ ipc ⇄ ui</span>
            </div>
            <ol className="pipeline">
              {PIPELINE.map((step, index) => (
                <li key={step}>
                  <span className="pipeline-index">{String(index + 1).padStart(2, "0")}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className={`status status-${status.tone}`} aria-live="polite">
            <div>
              <p className="status-title">{status.title}</p>
              <p className="status-detail">{status.detail}</p>
            </div>
            <span className="dot" aria-hidden="true" />
          </section>
        </div>

        <section className="stack" aria-labelledby="stack-title">
          <h2 id="stack-title">Stack de la fundación</h2>
          <ul className="chips">
            {STACK.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="footer">
        <span>Clean Architecture · SOLID · core independiente de la UI</span>
        <span className="mono">hecho para ser rápido</span>
      </footer>
    </div>
  )
}

function describeStatus(info: CoreInfo | null, error: string | null): Status {
  if (error !== null) {
    return {
      tone: "warn",
      title: "Vista previa en navegador",
      detail: "El core Tauri no está disponible en este contexto.",
    }
  }

  if (info !== null) {
    return {
      tone: "ok",
      title: `Core ${info.version}`,
      detail: `${info.architecture} · ${info.flavor} · ${formatSourceCount(info.sources)}`,
    }
  }

  return {
    tone: "idle",
    title: "Conectando con el core…",
    detail: "Carcaj está arrancando el núcleo local.",
  }
}

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M7 28 20 5" />
      <path d="M12 28 23 9" />
      <path d="M17 28 26 13" />
      <path d="M6 23h8" />
      <path d="M10 18h8" />
      <path d="M14 13h8" />
    </svg>
  )
}
