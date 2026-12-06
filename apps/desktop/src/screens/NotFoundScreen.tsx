import { Link } from "react-router-dom"

import { Logo } from "../components/Logo"

export function NotFoundScreen() {
  return (
    <div className="not-found">
      <Logo size={32} />
      <p className="mono">404</p>
      <h1>Esa ruta no existe</h1>
      <p className="settings-lede">El enlace puede estar mal escrito o la pantalla ya no existe.</p>
      <Link to="/" className="button primary">
        Volver al inicio
      </Link>
    </div>
  )
}
