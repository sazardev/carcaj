import { SettingSection } from "../../../components/settings/SettingSection"
import { usePreferences } from "../../../lib/preferences-context"
import { THEME_CHOICES } from "../../../lib/theme"

export function ThemeSection() {
  const { preferences, update } = usePreferences()

  return (
    <SettingSection
      title="Tema"
      description="Paletas monocromáticas; el resaltado de SQL y la tabla siguen la misma."
    >
      <fieldset className="theme-grid">
        <legend className="sr-only">Tema</legend>
        {THEME_CHOICES.map((option) => (
          <button
            key={option.id}
            type="button"
            className={preferences.theme === option.id ? "theme-card selected" : "theme-card"}
            aria-pressed={preferences.theme === option.id}
            onClick={() => update({ theme: option.id })}
          >
            {option.id === "system" ? (
              <span className="theme-swatch theme-swatch-system" aria-hidden="true">
                <span data-theme="paper" />
                <span data-theme="ink" />
              </span>
            ) : (
              <span className="theme-swatch" data-theme={option.id} aria-hidden="true">
                <span className="theme-swatch-dot" />
              </span>
            )}
            <span className="theme-card-label">{option.label}</span>
          </button>
        ))}
      </fieldset>
    </SettingSection>
  )
}
