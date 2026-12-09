import { useEffect, useRef, useState } from "react"

import { QueryWorkspace } from "../components/QueryWorkspace"
import { SourceSidebar } from "../components/SourceSidebar"
import { TopBar } from "../components/TopBar"
import { decodeQuery, MAX_RENDER_ROWS, mergeQueryTables } from "../lib/arrow"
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
import { loadSession, saveSession } from "../lib/recent-session"
import { SEED_SQL, seedQueryTable } from "../lib/seed"
import {
  closeTab,
  DEFAULT_MAX_ROWS,
  DEFAULT_SQL,
  MAX_TABS,
  newTab,
  nextTabId,
  type QueryTab,
  summaries,
  titleFor,
  updateTab,
} from "../lib/tabs"
import { createWorkspace, normalizeWorkspace, workspaceFileName } from "../lib/workspace"

type BridgeState = "connecting" | "ready" | "demo" | "unavailable"

export function WorkspaceScreen() {
  const seeded = isSeedMode()
  const [bridge, setBridge] = useState<BridgeState>("connecting")
  const [sources, setSources] = useState<readonly Source[]>([])
  const [volumes, setVolumes] = useState<readonly Volume[]>([])
  const [search, setSearch] = useState("")
  const [hits, setHits] = useState<readonly SearchHit[] | null>(null)
  const [restored] = useState(loadSession)
  const [tabs, setTabs] = useState<QueryTab[]>(() => {
    if (restored !== null) return restored.tabs
    const first = newTab(1, seeded ? SEED_SQL : DEFAULT_SQL, DEFAULT_MAX_ROWS)

    return [seeded ? { ...first, result: seedQueryTable() } : first]
  })
  const [activeId, setActiveId] = useState(() => restored?.activeId ?? 1)
  const [error, setError] = useState<string | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const cancelRequested = useRef(false)
  const interactive = bridge === "ready" || bridge === "demo"
  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0] ?? null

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

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveSession(tabs, activeId)
    }, 400)

    return () => {
      window.clearTimeout(timer)
    }
  }, [tabs, activeId])

  const refreshSources = async () => {
    setSources(await listSources())
  }

  const patchTab = (id: number, patch: Partial<Omit<QueryTab, "id">>) => {
    setTabs((current) => updateTab(current, id, patch))
  }

  const applySql = (value: string) => {
    setTabs((current) =>
      current.map((tab, index) =>
        tab.id === activeId ? { ...tab, sql: value, title: titleFor(value, index) } : tab,
      ),
    )
  }

  const handleSelectTab = (id: number) => {
    setActiveId(id)
  }

  const handleNewTab = () => {
    if (tabs.length >= MAX_TABS) return
    const id = nextTabId(tabs)
    setTabs((current) => [...current, newTab(id)])
    setActiveId(id)
  }

  const handleCloseTab = (id: number) => {
    const closed = closeTab(tabs, activeId, id)
    setTabs(closed.tabs)
    setActiveId(closed.activeId)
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

  const executeSql = async (sqlToRun: string, mode: "replace" | "append") => {
    const tab = activeTab
    if (tab === null) return
    setBusy(true)
    cancelRequested.current = false
    patchTab(tab.id, { error: null })
    try {
      const offset = mode === "append" && tab.result !== null ? tab.result.rows.length : 0
      const buffer = await runQuery(sqlToRun, tab.maxRows, offset)
      const page = decodeQuery(buffer)
      patchTab(tab.id, {
        result:
          mode === "append" && tab.result !== null ? mergeQueryTables(tab.result, page) : page,
        error: null,
      })
    } catch (reason) {
      patchTab(tab.id, {
        result: null,
        error: cancelRequested.current ? "Consulta cancelada" : errorMessage(reason),
      })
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

  const handleRun = (override?: string) => {
    void executeSql(override ?? activeTab?.sql ?? "", "replace")
  }

  const handleExplain = () => {
    const sql = activeTab?.sql ?? ""
    if (sql.trim() === "") return
    void executeSql(`EXPLAIN ${sql}`, "replace")
  }

  const handleLoadMore = () => {
    void executeSql(activeTab?.sql ?? "", "append")
  }

  const canLoadMore =
    !busy &&
    activeTab?.result !== null &&
    activeTab?.result !== undefined &&
    activeTab.result.rows.length < MAX_RENDER_ROWS &&
    activeTab.result.rows.length < activeTab.result.totalRows

  const handleSaveWorkspace = () => {
    const workspace = createWorkspace({
      sql: activeTab?.sql ?? "",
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
      applySql(workspace.sql)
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
          sql={activeTab?.sql ?? ""}
          maxRows={activeTab?.maxRows ?? DEFAULT_MAX_ROWS}
          busy={busy}
          disabled={!interactive}
          result={activeTab?.result ?? null}
          error={activeTab?.error ?? error}
          sources={sources}
          volumes={volumes}
          onSqlChange={applySql}
          onMaxRowsChange={(value) => {
            if (activeTab !== null) patchTab(activeTab.id, { maxRows: value })
          }}
          onRun={handleRun}
          onCancel={handleCancel}
          onLoadMore={handleLoadMore}
          canLoadMore={canLoadMore}
          onExplain={handleExplain}
          canExplain={!seeded}
          onSaveWorkspace={handleSaveWorkspace}
          onOpenWorkspace={handleOpenWorkspace}
          tabs={summaries(tabs)}
          activeTabId={activeId}
          onSelectTab={handleSelectTab}
          onNewTab={handleNewTab}
          onCloseTab={handleCloseTab}
        />
      </div>
    </div>
  )
}
