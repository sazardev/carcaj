import { useState } from "react"

import type { NewSource, SearchHit, Source, Volume } from "../lib/core"
import { SourceForm } from "./sources/SourceForm"
import { SourceHits } from "./sources/SourceHits"
import { SourceList } from "./sources/SourceList"
import { SourceSearch } from "./sources/SourceSearch"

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

      <SourceSearch search={search} disabled={disabled} error={error} onSearch={onSearch} />

      {adding ? (
        <SourceForm
          volumes={volumes}
          disabled={disabled}
          busy={busy}
          onAdd={onAdd}
          onCreated={() => setAdding(false)}
        />
      ) : null}

      <div className="source-scroll">
        {hits !== null ? (
          <SourceHits hits={hits} />
        ) : (
          <SourceList sources={sources} busy={busy} disabled={disabled} onRemove={onRemove} />
        )}
      </div>
    </aside>
  )
}
