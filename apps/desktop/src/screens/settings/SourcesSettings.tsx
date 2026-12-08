import { useEffect, useState } from "react"
import { Link } from "react-router-dom"

import { listSources, type Source } from "../../lib/core"
import { errorMessage } from "../../lib/errors"
import { formatKind } from "../../lib/format"
import { useTranslation } from "../../lib/use-translation"

export function SourcesSettings() {
  const [sources, setSources] = useState<readonly Source[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { t } = useTranslation()

  useEffect(() => {
    let active = true

    listSources()
      .then((loaded) => {
        if (active) setSources(loaded)
      })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason))
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <section className="settings-section">
      <h2>{t("settings.section.sources")}</h2>
      <p className="settings-lede">
        {t("sourcesSettings.lede")} <code>#/settings/sources/&lt;id&gt;</code>.
      </p>

      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}
      {sources === null && error === null ? <p className="empty">{t("common.loading")}</p> : null}
      {sources !== null && sources.length === 0 ? (
        <p className="empty">{t("sourcesSettings.empty")}</p>
      ) : null}

      {sources !== null ? (
        <ul className="settings-list">
          {sources.map((source) => (
            <li key={source.id}>
              <Link className="settings-source-link" to={`/settings/sources/${source.id}`}>
                <span>{source.name}</span>
                <span className="source-meta">{formatKind(source.kind)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}
