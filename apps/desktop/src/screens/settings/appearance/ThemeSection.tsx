import { SettingSection } from "../../../components/settings/SettingSection"
import type { MessageKey } from "../../../lib/i18n"
import { usePreferences } from "../../../lib/preferences-context"
import { THEME_CHOICES, type ThemeChoice } from "../../../lib/theme"
import { useTranslation } from "../../../lib/use-translation"

const THEME_LABEL_KEYS = {
  system: "theme.system",
  paper: "theme.paper",
  slate: "theme.slate",
  sand: "theme.sand",
  moss: "theme.moss",
  rose: "theme.rose",
  ink: "theme.ink",
  graphite: "theme.graphite",
  ocean: "theme.ocean",
  plum: "theme.plum",
  forest: "theme.forest",
  "solarized-light": "theme.solarizedLight",
  "solarized-dark": "theme.solarizedDark",
  "gruvbox-dark": "theme.gruvbox",
  nord: "theme.nord",
  dracula: "theme.dracula",
  monokai: "theme.monokai",
  "one-dark": "theme.oneDark",
  "tokyo-night": "theme.tokyoNight",
  "catppuccin-latte": "theme.catppuccinLatte",
  "catppuccin-mocha": "theme.catppuccinMocha",
} as const satisfies Record<ThemeChoice, MessageKey>

export function ThemeSection() {
  const { preferences, update } = usePreferences()
  const { t } = useTranslation()

  return (
    <SettingSection title={t("theme.title")} description={t("theme.description")}>
      <fieldset className="theme-grid">
        <legend className="sr-only">{t("theme.title")}</legend>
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
            <span className="theme-card-label">{t(THEME_LABEL_KEYS[option.id])}</span>
          </button>
        ))}
      </fieldset>
    </SettingSection>
  )
}
