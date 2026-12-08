import { Segmented, type SegmentOption } from "../../../components/settings/Segmented"
import { SettingRow } from "../../../components/settings/SettingRow"
import { SettingSection } from "../../../components/settings/SettingSection"
import type { LanguageChoice } from "../../../lib/i18n"
import { usePreferences } from "../../../lib/preferences-context"
import { useTranslation } from "../../../lib/use-translation"

export function LanguageSection() {
  const { preferences, update } = usePreferences()
  const { t } = useTranslation()
  const options: readonly SegmentOption<LanguageChoice>[] = [
    { value: "system", label: t("language.system") },
    { value: "es", label: t("language.es") },
    { value: "en", label: t("language.en") },
  ]

  return (
    <SettingSection title={t("language.title")} description={t("language.description")}>
      <SettingRow label={t("language.label")}>
        <Segmented
          label={t("language.label")}
          value={preferences.language}
          options={options}
          onChange={(value) => update({ language: value })}
        />
      </SettingRow>
    </SettingSection>
  )
}
