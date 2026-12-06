import { Link, NavLink, Outlet, useLocation } from "react-router-dom"

import { Logo } from "../components/Logo"

const SECTIONS = [
  { to: "appearance", label: "Apariencia" },
  { to: "sources", label: "Fuentes" },
  { to: "about", label: "Acerca de" },
] as const

export function SettingsScreen() {
  const location = useLocation()

  return (
    <div className="settings">
      <header className="settings-topbar">
        <Link to="/" className="button ghost small">
          ← Volver
        </Link>
        <div className="settings-title">
          <Logo />
          <h1>Ajustes</h1>
          <code className="deep-link">#{location.pathname}</code>
        </div>
      </header>
      <div className="settings-body">
        <nav className="settings-nav" aria-label="Secciones de ajustes">
          {SECTIONS.map((section) => (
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
