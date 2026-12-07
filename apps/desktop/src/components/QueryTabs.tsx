import { MAX_TABS, type TabSummary } from "../lib/tabs"

type Props = {
  readonly tabs: readonly TabSummary[]
  readonly activeId: number
  readonly onSelect: (id: number) => void
  readonly onNew: () => void
  readonly onClose: (id: number) => void
}

/** Query tabs above the SQL editor. */
export function QueryTabs({ tabs, activeId, onSelect, onNew, onClose }: Props) {
  return (
    <div className="query-tabs" role="tablist" aria-label="Consultas">
      {tabs.map((tab) => (
        <div key={tab.id} className={tab.id === activeId ? "query-tab active" : "query-tab"}>
          <button
            type="button"
            role="tab"
            aria-selected={tab.id === activeId}
            onClick={() => {
              onSelect(tab.id)
            }}
          >
            {tab.title}
          </button>
          <button
            type="button"
            className="query-tab-close"
            aria-label={`Cerrar ${tab.title}`}
            onClick={() => {
              onClose(tab.id)
            }}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        className="query-tab-new"
        aria-label="Nueva consulta"
        onClick={onNew}
        disabled={tabs.length >= MAX_TABS}
      >
        +
      </button>
    </div>
  )
}
