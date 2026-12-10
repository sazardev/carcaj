import { Segmented, type SegmentOption } from "../../../components/settings/Segmented"
import { SettingRow } from "../../../components/settings/SettingRow"
import { SettingSection } from "../../../components/settings/SettingSection"
import { Toggle } from "../../../components/settings/Toggle"
import type {
  CodeFont,
  CodeSize,
  FontWeight,
  LineHeight,
  UiFont,
  UiSize,
} from "../../../lib/preferences"
import { MAX_FONT_NAME } from "../../../lib/preferences"
import { usePreferences } from "../../../lib/preferences-context"
import { useTranslation } from "../../../lib/use-translation"

export function TypographySection() {
  const { preferences, update } = usePreferences()
  const { t } = useTranslation()
  const uiFontOptions: readonly SegmentOption<UiFont>[] = [
    { value: "sans", label: "Geist" },
    { value: "mono", label: "Geist Mono" },
    { value: "system", label: t("typography.system") },
    { value: "custom", label: t("typography.custom") },
  ]
  const codeFontOptions: readonly SegmentOption<CodeFont>[] = [
    { value: "geist", label: t("typography.codeFont.geist") },
    { value: "system", label: t("typography.codeFont.system") },
  ]
  const codeSizeOptions: readonly SegmentOption<CodeSize>[] = [
    { value: "small", label: t("typography.small") },
    { value: "normal", label: t("typography.normal") },
    { value: "large", label: t("typography.large") },
  ]
  const uiSizeOptions: readonly SegmentOption<UiSize>[] = [
    { value: "small", label: t("typography.small") },
    { value: "normal", label: t("typography.normal") },
    { value: "large", label: t("typography.large") },
  ]
  const lineHeightOptions: readonly SegmentOption<LineHeight>[] = [
    { value: "tight", label: t("typography.lineHeight.tight") },
    { value: "normal", label: t("typography.normal") },
    { value: "relaxed", label: t("typography.lineHeight.relaxed") },
  ]
  const fontWeightOptions: readonly SegmentOption<FontWeight>[] = [
    { value: "normal", label: t("typography.weight.normal") },
    { value: "medium", label: t("typography.weight.medium") },
    { value: "semibold", label: t("typography.weight.semibold") },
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
      {preferences.uiFont === "custom" ? (
        <SettingRow label={t("typography.customFont")} hint={t("typography.customFont.hint")}>
          <label className="field">
            <span className="sr-only">{t("typography.customFont")}</span>
            <input
              type="text"
              value={preferences.customFont}
              maxLength={MAX_FONT_NAME}
              placeholder={t("typography.customFont.placeholder")}
              onChange={(event) => update({ customFont: event.target.value })}
            />
          </label>
        </SettingRow>
      ) : null}
      <SettingRow label={t("typography.uiSize")} hint={t("typography.uiSize.hint")}>
        <Segmented
          label={t("typography.uiSize")}
          value={preferences.uiSize}
          options={uiSizeOptions}
          onChange={(value) => update({ uiSize: value })}
        />
      </SettingRow>
      <SettingRow label={t("typography.lineHeight")} hint={t("typography.lineHeight.hint")}>
        <Segmented
          label={t("typography.lineHeight")}
          value={preferences.lineHeight}
          options={lineHeightOptions}
          onChange={(value) => update({ lineHeight: value })}
        />
      </SettingRow>
      <SettingRow label={t("typography.weight")} hint={t("typography.weight.hint")}>
        <Segmented
          label={t("typography.weight")}
          value={preferences.fontWeight}
          options={fontWeightOptions}
          onChange={(value) => update({ fontWeight: value })}
        />
      </SettingRow>
      <SettingRow label={t("typography.codeFont")} hint={t("typography.codeFont.hint")}>
        <Segmented
          label={t("typography.codeFont")}
          value={preferences.codeFont}
          options={codeFontOptions}
          onChange={(value) => update({ codeFont: value })}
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
