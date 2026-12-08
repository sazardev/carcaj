import { useEffect, useState } from "react"

import { type CoreInfo, readCoreInfo } from "../../lib/core"
import { errorMessage } from "../../lib/errors"
import { useTranslation } from "../../lib/use-translation"

export function AboutSettings() {
  const [info, setInfo] = useState<CoreInfo | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { t } = useTranslation()

  useEffect(() => {
    let active = true

    readCoreInfo()
      .then((loaded) => {
        if (active) setInfo(loaded)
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
      <h2>{t("about.title")}</h2>
      <p className="settings-lede">{t("about.lede")}</p>

      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      {info ? (
        <dl className="detail-grid">
          <dt>{t("about.version")}</dt>
          <dd>{info.version}</dd>
          <dt>{t("about.flavor")}</dt>
          <dd>{info.flavor}</dd>
          <dt>{t("about.architecture")}</dt>
          <dd>{info.architecture}</dd>
          <dt>{t("about.sources")}</dt>
          <dd>{info.sources}</dd>
        </dl>
      ) : null}
    </section>
  )
}
