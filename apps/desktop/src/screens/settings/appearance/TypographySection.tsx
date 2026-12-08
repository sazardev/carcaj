import { Segmented, type SegmentOption } from "../../../components/settings/Segmented"
import { SettingRow } from "../../../components/settings/SettingRow"
import { SettingSection } from "../../../components/settings/SettingSection"
import { Toggle } from "../../../components/settings/Toggle"
import type { CodeSize, UiFont } from "../../../lib/preferences"
import { usePreferences } from "../../../lib/preferences-context"
import { useTranslation } from "../../../lib/use-translation"

export function TypographySection() {
  const { preferences, update } = usePreferences()
  const { t } = useTranslation()
  const uiFontOptions: readonly SegmentOption<UiFont>[] = [
    { value: "sans", label: "Geist" },
    { value: "mono", label: "Geist Mono" },
    { value: "system", label: t("typography.system") },
  ]
  const codeSizeOptions: readonly SegmentOption<CodeSize>[] = [
    { value: "small", label: t("typography.small") },
    { value: "normal", label: t("typography.normal") },
    { value: "large", label: t("typography.large") },
  ]

  return (
    <SettingSection title={t("typography.title")} description={t("typography.description")}>
      <SettingRow label={t("typography.uiFont")} hint={t("typography.uiFont.hint")}>
        <Segmented
          label={t("typography.uiFont")}
          value={preferences.uiFont}
          options={uiFontOptions}
          onChange={(value) => update({ uiFont: value })}
        />
      </SettingRow>
      <SettingRow label={t("typography.codeSize")} hint={t("typography.codeSize.hint")}>
        <Segmented
          label={t("typography.codeSize")}
          value={preferences.codeSize}
          options={codeSizeOptions}
          onChange={(value) => update({ codeSize: value })}
        />
      </SettingRow>
      <SettingRow label={t("typography.wrap")} hint={t("typography.wrap.hint")}>
        <Toggle
          label={t("typography.wrap")}
          checked={preferences.editorWrap}
          onChange={(checked) => update({ editorWrap: checked })}
        />
      </SettingRow>
      <pre className="type-preview">{`SELECT region, sum(amount) AS total
FROM ventas
GROUP BY region
ORDER BY total DESC;`}</pre>
    </SettingSection>
  )
}
