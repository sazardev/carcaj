import type { ReactNode } from "react"

type Props = {
  readonly label: string
  readonly hint?: string
  readonly children: ReactNode
}

export function SettingRow({ label, hint, children }: Props) {
  return (
    <div className="setting-row">
      <div className="setting-copy">
        <span className="setting-label">{label}</span>
        {hint !== undefined ? <span className="setting-hint">{hint}</span> : null}
      </div>
      {children}
    </div>
  )
}
