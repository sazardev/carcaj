import { Link } from "react-router-dom"

import { Logo } from "../components/Logo"
import { useTranslation } from "../lib/use-translation"

export function NotFoundScreen() {
  const { t } = useTranslation()

  return (
    <div className="not-found">
      <Logo size={32} />
      <p className="mono">404</p>
      <h1>{t("notFound.title")}</h1>
      <p className="settings-lede">{t("notFound.lede")}</p>
      <Link to="/" className="button primary">
        {t("notFound.home")}
      </Link>
    </div>
  )
}
