import { Segmented, type SegmentOption } from "../../../components/settings/Segmented"
import { SettingRow } from "../../../components/settings/SettingRow"
import { SettingSection } from "../../../components/settings/SettingSection"
import {
  RUN_SHORTCUT_LABELS,
  RUN_SHORTCUT_VALUES,
  type RunShortcut,
} from "../../../lib/preferences"
import { usePreferences } from "../../../lib/preferences-context"

const RUN_SHORTCUT_OPTIONS: readonly SegmentOption<RunShortcut>[] = RUN_SHORTCUT_VALUES.map(
  (value) => ({ value, label: RUN_SHORTCUT_LABELS[value] }),
)

export function ShortcutSection() {
  const { preferences, update } = usePreferences()

  return (
    <SettingSection title="Atajos" description="Teclas para las acciones principales.">
      <SettingRow label="Ejecutar consulta" hint="Funciona dentro del editor SQL">
        <Segmented
          label="Ejecutar consulta"
          value={preferences.runShortcut}
          options={RUN_SHORTCUT_OPTIONS}
          onChange={(value) => update({ runShortcut: value })}
        />
      </SettingRow>
      <ul className="shortcut-list">
        <li>
          <span>Ejecutar consulta</span>
          <kbd>{RUN_SHORTCUT_LABELS[preferences.runShortcut]}</kbd>
        </li>
        <li>
          <span>Abrir ajustes</span>
          <kbd>Ctrl/⌘ + ,</kbd>
        </li>
        <li>
          <span>Paleta de comandos</span>
          <kbd>Ctrl/⌘ + K</kbd>
        </li>
      </ul>
    </SettingSection>
  )
}
