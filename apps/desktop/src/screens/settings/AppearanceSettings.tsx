import { usePreferences } from "../../lib/preferences-context"
import { InterfaceSection } from "./appearance/InterfaceSection"
import { ShortcutSection } from "./appearance/ShortcutSection"
import { ThemeSection } from "./appearance/ThemeSection"
import { TypographySection } from "./appearance/TypographySection"

export function AppearanceSettings() {
  const { reset } = usePreferences()

  return (
    <section className="settings-section">
      <h2>Apariencia</h2>
      <p className="settings-lede">
        Personaliza la interfaz. Todo se guarda en este equipo y se aplica al instante.
      </p>

      <div className="settings-appearance-grid">
        <ThemeSection />
        <TypographySection />
        <InterfaceSection />
        <ShortcutSection />
      </div>

      <div className="settings-actions">
        <button type="button" className="button ghost" onClick={reset}>
          Restablecer apariencia
        </button>
      </div>
    </section>
  )
}
