import { Link, NavLink, Outlet, useLocation } from "react-router-dom"

import { Logo } from "../components/Logo"
import { useTranslation } from "../lib/use-translation"

export function SettingsScreen() {
  const location = useLocation()
  const { t } = useTranslation()
  const sections = [
    { to: "appearance", label: t("settings.section.appearance") },
    { to: "sources", label: t("settings.section.sources") },
    { to: "about", label: t("settings.section.about") },
  ] as const

  return (
    <div className="settings">
      <header className="settings-topbar">
        <Link to="/" className="button ghost small">
          ← {t("settings.back")}
        </Link>
        <div className="settings-title">
          <Logo />
          <h1>{t("settings.title")}</h1>
          <code className="deep-link">#{location.pathname}</code>
        </div>
      </header>
      <div className="settings-body">
        <nav className="settings-nav" aria-label={t("settings.sections")}>
          {sections.map((section) => (
            <NavLink
              key={section.to}
              to={section.to}
              className={({ isActive }) => (isActive ? "settings-link active" : "settings-link")}
            >
              {section.label}
            </NavLink>
          ))}
        </nav>
        <main className="settings-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
