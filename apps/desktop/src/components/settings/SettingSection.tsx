import type { ReactNode } from "react"

type Props = {
  readonly title: string
  readonly description?: string
  readonly children: ReactNode
}

export function SettingSection({ title, description, children }: Props) {
  return (
    <section className="setting-section">
      <header>
        <h3>{title}</h3>
        {description !== undefined ? <p>{description}</p> : null}
      </header>
      <div className="setting-rows">{children}</div>
    </section>
  )
}
