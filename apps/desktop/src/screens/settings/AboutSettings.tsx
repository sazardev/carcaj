import { useEffect, useState } from "react"

import { type CoreInfo, readCoreInfo } from "../../lib/core"
import { errorMessage } from "../../lib/errors"

export function AboutSettings() {
  const [info, setInfo] = useState<CoreInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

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
      <h2>Acerca de</h2>
      <p className="settings-lede">
        Carcaj es local-first: el core corre en tu equipo y la UI solo habla con él.
      </p>

      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}

      {info ? (
        <dl className="detail-grid">
          <dt>versión</dt>
          <dd>{info.version}</dd>
          <dt>flavor</dt>
          <dd>{info.flavor}</dd>
          <dt>arquitectura</dt>
          <dd>{info.architecture}</dd>
          <dt>fuentes</dt>
          <dd>{info.sources}</dd>
        </dl>
      ) : null}
    </section>
  )
}
