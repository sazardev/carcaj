import { Link } from "react-router-dom"

import type { CoreInfo } from "../lib/core"
import { formatSourceCount } from "../lib/format"
import { Logo } from "./Logo"

export type BridgeState = "connecting" | "ready" | "demo" | "unavailable"

const BRIDGE_LABELS: Record<BridgeState, string> = {
  connecting: "Conectando",
  ready: "Core conectado",
  demo: "Modo demo",
  unavailable: "Sin conexión",
}

type Props = {
  readonly core: CoreInfo | null
  readonly bridge: BridgeState
  readonly sourceCount: number
}

export function TopBar({ core, bridge, sourceCount }: Props) {
  return (
    <header className="topbar">
      <div className="brand">
        <Logo />
        <div>
          <p className="brand-name">Carcaj</p>
          <p className="brand-sub">análisis de datos local</p>
        </div>
      </div>
      <div className="topbar-meta">
        <span className="meta-item">{formatSourceCount(sourceCount)}</span>
        {core !== null ? <span className="meta-item mono">{core.flavor}</span> : null}
        <span className={`bridge bridge-${bridge}`}>
          <span className="dot" aria-hidden="true" />
          {BRIDGE_LABELS[bridge]}
        </span>
        <Link to="/settings" className="icon-button" aria-label="Ajustes" title="Ajustes">
          <GearIcon />
        </Link>
      </div>
    </header>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  )
}
