import { useEffect, useRef, useState } from "react"

import { QueryWorkspace } from "../components/QueryWorkspace"
import { SourceSidebar } from "../components/SourceSidebar"
import { TopBar } from "../components/TopBar"
import { decodeQuery, type QueryTable } from "../lib/arrow"
import {
  addSource,
  cancelQuery,
  isSeedMode,
  listSources,
  listVolumes,
  type NewSource,
  readCoreInfo,
  removeSource,
  runQuery,
  type SearchHit,
  type Source,
  searchSources,
  type Volume,
} from "../lib/core"
import { errorMessage } from "../lib/errors"
import { downloadText } from "../lib/export"
import { SEED_SQL, seedQueryTable } from "../lib/seed"
import { createWorkspace, normalizeWorkspace, workspaceFileName } from "../lib/workspace"

type BridgeState = "connecting" | "ready" | "demo" | "unavailable"

export function WorkspaceScreen() {
  const seeded = isSeedMode()
  const [bridge, setBridge] = useState<BridgeState>("connecting")
  const [sources, setSources] = useState<readonly Source[]>([])
  const [volumes, setVolumes] = useState<readonly Volume[]>([])
  const [search, setSearch] = useState("")
  const [hits, setHits] = useState<readonly SearchHit[] | null>(null)
  const [sql, setSql] = useState(() =>
    seeded ? SEED_SQL : "SELECT 42 AS answer, 'carcaj' AS name",
  )
  const [maxRows, setMaxRows] = useState(500)
  const [result, setResult] = useState<QueryTable | null>(() => (seeded ? seedQueryTable() : null))
  const [error, setError] = useState<string | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const cancelRequested = useRef(false)
  const interactive = bridge === "ready" || bridge === "demo"

  useEffect(() => {
    let active = true

    Promise.all([readCoreInfo(), listSources()])
      .then(([, loaded]) => {
        if (!active) return
        setSources(loaded)
        setBridge(seeded ? "demo" : "ready")
      })
      .catch(() => {
        if (!active) return
        setBridge("unavailable")
        setError(
          "El core no está disponible en este contexto. Abre la app de escritorio con `pnpm --dir apps/desktop tauri dev`.",
        )
      })

    return () => {
      active = false
    }
  }, [seeded])

  useEffect(() => {
    let active = true

    listVolumes()
      .then((found) => {
        if (active) setVolumes(found)
      })
      .catch(() => {
        if (active) setVolumes([])
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const text = search.trim()
    if (text === "") {
      setHits(null)
      setSearchError(null)
      return
    }

    let active = true
    const timer = window.setTimeout(() => {
      searchSources(text)
        .then((found) => {
          if (active) {
            setHits(found)
            setSearchError(null)
          }
        })
        .catch((reason: unknown) => {
          if (active) setSearchError(errorMessage(reason))
        })
    }, 200)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [search])

  const refreshSources = async () => {
    setSources(await listSources())
  }

  const handleAdd = async (input: NewSource): Promise<boolean> => {
    setBusy(true)
    setError(null)
    try {
      await addSource(input)
      await refreshSources()
      setSearch("")
      return true
    } catch (reason) {
      setError(errorMessage(reason))
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleRemove = async (id: string) => {
    setBusy(true)
    setError(null)
    try {
      await removeSource(id)
      await refreshSources()
      setSearch("")
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  const handleRun = async () => {
    setBusy(true)
    setError(null)
    cancelRequested.current = false
    try {
      const buffer = await runQuery(sql, maxRows)
      setResult(decodeQuery(buffer))
    } catch (reason) {
      setResult(null)
      setError(cancelRequested.current ? "Consulta cancelada" : errorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  const handleCancel = () => {
    cancelRequested.current = true
    cancelQuery().catch((reason: unknown) => {
      setError(errorMessage(reason))
    })
  }

  const handleSaveWorkspace = () => {
    const workspace = createWorkspace({
      sql,
      sources: sources.map((source) => ({
        name: source.name,
        kind: source.kind,
        location: source.location,
      })),
    })
    downloadText(workspaceFileName(), "application/json", JSON.stringify(workspace, null, 2))
  }

  const handleOpenWorkspace = async (file: File) => {
    setBusy(true)
    setError(null)
    try {
      const parsed: unknown = JSON.parse(await file.text())
      const workspace = normalizeWorkspace(parsed)
      if (workspace === null) {
        setError("El archivo no es un workspace de Carcaj válido.")
        return
      }
      setSql(workspace.sql)
      const existing = new Set(
        (await listSources()).map((source) => `${source.name}\u0000${source.location}`),
      )
      for (const source of workspace.sources) {
        if (existing.has(`${source.name}\u0000${source.location}`)) continue
        await addSource(source)
        existing.add(`${source.name}\u0000${source.location}`)
      }
      await refreshSources()
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <TopBar />
      <div className="app-body">
        <SourceSidebar
          sources={sources}
          hits={hits}
          search={search}
          busy={busy}
          disabled={!interactive}
          error={searchError}
          volumes={volumes}
          onSearch={setSearch}
          onAdd={handleAdd}
          onRemove={handleRemove}
        />
        <QueryWorkspace
          sql={sql}
          maxRows={maxRows}
          busy={busy}
          disabled={!interactive}
          result={result}
          error={error}
          sources={sources}
          volumes={volumes}
          onSqlChange={setSql}
          onMaxRowsChange={setMaxRows}
          onRun={handleRun}
          onCancel={handleCancel}
          onSaveWorkspace={handleSaveWorkspace}
          onOpenWorkspace={handleOpenWorkspace}
        />
      </div>
    </div>
  )
}
