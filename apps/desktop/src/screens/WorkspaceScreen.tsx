import { useEffect, useState } from "react"

import { QueryWorkspace } from "../components/QueryWorkspace"
import { SourceSidebar } from "../components/SourceSidebar"
import { type BridgeState, TopBar } from "../components/TopBar"
import { decodeQuery, type QueryTable } from "../lib/arrow"
import {
  addSource,
  type CoreInfo,
  isSeedMode,
  listSources,
  type NewSource,
  readCoreInfo,
  removeSource,
  runQuery,
  type SearchHit,
  type Source,
  searchSources,
} from "../lib/core"
import { errorMessage } from "../lib/errors"
import { SEED_SQL, seedQueryTable } from "../lib/seed"

export function WorkspaceScreen() {
  const seeded = isSeedMode()
  const [bridge, setBridge] = useState<BridgeState>("connecting")
  const [core, setCore] = useState<CoreInfo | null>(null)
  const [sources, setSources] = useState<readonly Source[]>([])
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
  const interactive = bridge === "ready" || bridge === "demo"

  useEffect(() => {
    let active = true

    Promise.all([readCoreInfo(), listSources()])
      .then(([info, loaded]) => {
        if (!active) return
        setCore(info)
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
    try {
      const buffer = await runQuery(sql, maxRows)
      setResult(decodeQuery(buffer))
    } catch (reason) {
      setResult(null)
      setError(errorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <TopBar core={core} bridge={bridge} sourceCount={sources.length} />
      <div className="app-body">
        <SourceSidebar
          sources={sources}
          hits={hits}
          search={search}
          busy={busy}
          disabled={!interactive}
          error={searchError}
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
          onSqlChange={setSql}
          onMaxRowsChange={setMaxRows}
          onRun={handleRun}
        />
      </div>
      <footer className="statusbar">
        <span>{core ? `core ${core.version} · ${core.architecture}` : "core no disponible"}</span>
        <span className="mono">local-first · Arrow IPC</span>
      </footer>
    </div>
  )
}
