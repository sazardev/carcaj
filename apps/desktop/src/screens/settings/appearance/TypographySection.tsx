import { Segmented, type SegmentOption } from "../../../components/settings/Segmented"
import { SettingRow } from "../../../components/settings/SettingRow"
import { SettingSection } from "../../../components/settings/SettingSection"
import { Toggle } from "../../../components/settings/Toggle"
import type { CodeSize, UiFont } from "../../../lib/preferences"
import { usePreferences } from "../../../lib/preferences-context"

const UI_FONT_OPTIONS: readonly SegmentOption<UiFont>[] = [
  { value: "sans", label: "Geist" },
  { value: "mono", label: "Geist Mono" },
  { value: "system", label: "Sistema" },
]

const CODE_SIZE_OPTIONS: readonly SegmentOption<CodeSize>[] = [
  { value: "small", label: "Pequeño" },
  { value: "normal", label: "Normal" },
  { value: "large", label: "Grande" },
]

export function TypographySection() {
  const { preferences, update } = usePreferences()

  return (
    <SettingSection
      title="Tipografía"
      description="Fuente de la interfaz y tamaño del código y los datos."
    >
      <SettingRow label="Fuente de la interfaz" hint="Geist Sans, Geist Mono o la del sistema">
        <Segmented
          label="Fuente de la interfaz"
          value={preferences.uiFont}
          options={UI_FONT_OPTIONS}
          onChange={(value) => update({ uiFont: value })}
        />
      </SettingRow>
      <SettingRow label="Tamaño del código" hint="Editor SQL, tabla y metadatos">
        <Segmented
          label="Tamaño del código"
          value={preferences.codeSize}
          options={CODE_SIZE_OPTIONS}
          onChange={(value) => update({ codeSize: value })}
        />
      </SettingRow>
      <SettingRow label="Ajuste de línea" hint="El editor SQL envuelve las líneas largas">
        <Toggle
          label="Ajuste de línea"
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
