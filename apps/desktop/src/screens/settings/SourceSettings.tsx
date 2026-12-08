import { useEffect, useState } from "react"
import { Link, useParams } from "react-router-dom"

import { listSources, type Source } from "../../lib/core"
import { errorMessage } from "../../lib/errors"
import { formatKind } from "../../lib/format"
import { useTranslation } from "../../lib/use-translation"

export function SourceSettings() {
  const { sourceId } = useParams<{ sourceId: string }>()
  const [source, setSource] = useState<Source | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const { t } = useTranslation()

  useEffect(() => {
    if (sourceId === undefined) return

    let active = true

    listSources()
      .then((all) => {
        if (active) setSource(all.find((item) => item.id === sourceId) ?? null)
      })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason))
      })

    return () => {
      active = false
    }
  }, [sourceId])

  return (
    <section className="settings-section">
      <nav className="breadcrumbs" aria-label={t("source.breadcrumb")}>
        <Link to="/settings/sources">{t("settings.section.sources")}</Link>
        <span>/</span>
        <span>{source?.name ?? sourceId ?? t("source.unknown")}</span>
      </nav>
      <h2>{source?.name ?? t("source.title")}</h2>

      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}
      {source === undefined && error === null ? (
        <p className="empty">{t("common.loading")}</p>
      ) : null}
      {source === null ? <p className="empty">{t("source.missing")}</p> : null}

      {source ? (
        <dl className="detail-grid">
          <dt>{t("source.id")}</dt>
          <dd>{source.id}</dd>
          <dt>{t("source.name")}</dt>
          <dd>{source.name}</dd>
          <dt>{t("source.kind")}</dt>
          <dd>{formatKind(source.kind)}</dd>
          <dt>{t("source.location")}</dt>
          <dd>{source.location}</dd>
        </dl>
      ) : null}
    </section>
  )
}
