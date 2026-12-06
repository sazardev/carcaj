import { Segmented, type SegmentOption } from "../../../components/settings/Segmented"
import { SettingRow } from "../../../components/settings/SettingRow"
import { SettingSection } from "../../../components/settings/SettingSection"
import { Toggle } from "../../../components/settings/Toggle"
import type { Density, SidebarPosition, SidebarWidth } from "../../../lib/preferences"
import { usePreferences } from "../../../lib/preferences-context"

const DENSITY_OPTIONS: readonly SegmentOption<Density>[] = [
  { value: "compact", label: "Compacta" },
  { value: "normal", label: "Normal" },
  { value: "spacious", label: "Amplia" },
]

const SIDEBAR_OPTIONS: readonly SegmentOption<SidebarPosition>[] = [
  { value: "left", label: "Izquierda" },
  { value: "right", label: "Derecha" },
]

const SIDEBAR_WIDTH_OPTIONS: readonly SegmentOption<SidebarWidth>[] = [
  { value: "narrow", label: "Estrecha" },
  { value: "normal", label: "Normal" },
  { value: "wide", label: "Amplia" },
]

export function InterfaceSection() {
  const { preferences, update } = usePreferences()

  return (
    <SettingSection title="Interfaz" description="Densidad, distribución, movimiento y tabla.">
      <SettingRow label="Densidad" hint="Espaciado general de la app">
        <Segmented
          label="Densidad"
          value={preferences.density}
          options={DENSITY_OPTIONS}
          onChange={(value) => update({ density: value })}
        />
      </SettingRow>
      <SettingRow label="Barra lateral" hint="Posición del panel de fuentes">
        <Segmented
          label="Barra lateral"
          value={preferences.sidebar}
          options={SIDEBAR_OPTIONS}
          onChange={(value) => update({ sidebar: value })}
        />
      </SettingRow>
      <SettingRow label="Ancho de la barra" hint="Tamaño del panel de fuentes">
        <Segmented
          label="Ancho de la barra"
          value={preferences.sidebarWidth}
          options={SIDEBAR_WIDTH_OPTIONS}
          onChange={(value) => update({ sidebarWidth: value })}
        />
      </SettingRow>
      <SettingRow label="Animaciones" hint="Transiciones suaves al interactuar">
        <Toggle
          label="Animaciones"
          checked={preferences.motion === "on"}
          onChange={(checked) => update({ motion: checked ? "on" : "off" })}
        />
      </SettingRow>
      <SettingRow label="Filas alternas" hint="Fondo sutil en las filas pares de la tabla">
        <Toggle
          label="Filas alternas"
          checked={preferences.tableStripes}
          onChange={(checked) => update({ tableStripes: checked })}
        />
      </SettingRow>
    </SettingSection>
  )
}
