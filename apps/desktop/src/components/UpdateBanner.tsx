import type { Update } from "@tauri-apps/plugin-updater"
import { useEffect, useState } from "react"

import { checkForUpdate, installUpdate } from "../lib/updater"

type State =
  | { readonly status: "hidden" }
  | { readonly status: "available"; readonly update: Update }
  | { readonly status: "installing" }
  | { readonly status: "error"; readonly message: string }

/** Checks for updates on startup and offers a one-click install. */
export function UpdateBanner() {
  const [state, setState] = useState<State>({ status: "hidden" })

  useEffect(() => {
    let active = true

    checkForUpdate()
      .then((update) => {
        if (active && update !== null) setState({ status: "available", update })
      })
      .catch(() => {
        if (active) setState({ status: "hidden" })
      })

    return () => {
      active = false
    }
  }, [])

  if (state.status === "hidden") return null

  const install = async (update: Update) => {
    setState({ status: "installing" })
    try {
      await installUpdate(update)
    } catch (reason) {
      setState({
        status: "error",
        message: reason instanceof Error ? reason.message : String(reason),
      })
    }
  }

  return (
    <div className="update-banner" role="status">
      {state.status === "available" ? (
        <>
          <span>Carcaj {state.update.version} disponible</span>
          <button
            type="button"
            className="button small"
            onClick={() => {
              void install(state.update)
            }}
          >
            Actualizar
          </button>
        </>
      ) : null}
      {state.status === "installing" ? <span>Instalando actualización…</span> : null}
      {state.status === "error" ? <span>No se pudo actualizar: {state.message}</span> : null}
      {state.status !== "installing" ? (
        <button
          type="button"
          className="icon-button"
          onClick={() => {
            setState({ status: "hidden" })
          }}
          aria-label="Descartar"
        >
          ×
        </button>
      ) : null}
    </div>
  )
}
