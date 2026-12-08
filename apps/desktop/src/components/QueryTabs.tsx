import { MAX_TABS, type TabSummary } from "../lib/tabs"
import { useTranslation } from "../lib/use-translation"

type Props = {
  readonly tabs: readonly TabSummary[]
  readonly activeId: number
  readonly onSelect: (id: number) => void
  readonly onNew: () => void
  readonly onClose: (id: number) => void
}

/** Query tabs above the SQL editor. */
export function QueryTabs({ tabs, activeId, onSelect, onNew, onClose }: Props) {
  const { t } = useTranslation()

  return (
    <div className="query-tabs" role="tablist" aria-label={t("query.tabs")}>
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
            aria-label={t("query.closeTab", { title: tab.title })}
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
        aria-label={t("query.newTab")}
        onClick={onNew}
        disabled={tabs.length >= MAX_TABS}
      >
        +
      </button>
    </div>
  )
}
