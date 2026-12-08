import { usePreferences } from "../../lib/preferences-context"
import { useTranslation } from "../../lib/use-translation"
import { InterfaceSection } from "./appearance/InterfaceSection"
import { LanguageSection } from "./appearance/LanguageSection"
import { ShortcutSection } from "./appearance/ShortcutSection"
import { ThemeSection } from "./appearance/ThemeSection"
import { TypographySection } from "./appearance/TypographySection"

export function AppearanceSettings() {
  const { reset } = usePreferences()
  const { t } = useTranslation()

  return (
    <section className="settings-section">
      <h2>{t("appearance.title")}</h2>
      <p className="settings-lede">{t("appearance.lede")}</p>

      <div className="settings-appearance-grid">
        <ThemeSection />
        <TypographySection />
        <InterfaceSection />
        <LanguageSection />
        <ShortcutSection />
      </div>

      <div className="settings-actions">
        <button type="button" className="button ghost" onClick={reset}>
          {t("appearance.reset")}
        </button>
      </div>
    </section>
  )
}
