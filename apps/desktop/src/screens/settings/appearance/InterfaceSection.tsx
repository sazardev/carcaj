import { Segmented, type SegmentOption } from "../../../components/settings/Segmented"
import { SettingRow } from "../../../components/settings/SettingRow"
import { SettingSection } from "../../../components/settings/SettingSection"
import { Toggle } from "../../../components/settings/Toggle"
import type {
  ContrastPreference,
  Density,
  LayoutMode,
  RadiusPreference,
  SidebarPosition,
  SidebarWidth,
  SplitRatio,
} from "../../../lib/preferences"
import { usePreferences } from "../../../lib/preferences-context"
import { useTranslation } from "../../../lib/use-translation"

export function InterfaceSection() {
  const { preferences, update } = usePreferences()
  const { t } = useTranslation()
  const density: readonly SegmentOption<Density>[] = [
    { value: "compact", label: t("interface.density.compact") },
    { value: "normal", label: t("interface.density.normal") },
    { value: "spacious", label: t("interface.density.spacious") },
  ]
  const sidebar: readonly SegmentOption<SidebarPosition>[] = [
    { value: "left", label: t("interface.sidebar.left") },
    { value: "right", label: t("interface.sidebar.right") },
  ]
  const sidebarWidth: readonly SegmentOption<SidebarWidth>[] = [
    { value: "narrow", label: t("interface.sidebarWidth.narrow") },
    { value: "normal", label: t("interface.sidebarWidth.normal") },
    { value: "wide", label: t("interface.sidebarWidth.wide") },
  ]
  const layout: readonly SegmentOption<LayoutMode>[] = [
    { value: "stacked", label: t("interface.layout.stacked") },
    { value: "split", label: t("interface.layout.split") },
  ]
  const split: readonly SegmentOption<SplitRatio>[] = [
    { value: "editor", label: t("interface.split.editor") },
    { value: "even", label: t("interface.split.even") },
    { value: "results", label: t("interface.split.results") },
  ]
  const contrast: readonly SegmentOption<ContrastPreference>[] = [
    { value: "normal", label: t("interface.contrast.normal") },
    { value: "high", label: t("interface.contrast.high") },
  ]
  const radius: readonly SegmentOption<RadiusPreference>[] = [
    { value: "sharp", label: t("interface.radius.sharp") },
    { value: "normal", label: t("interface.radius.normal") },
    { value: "soft", label: t("interface.radius.soft") },
  ]

  return (
    <SettingSection title={t("interface.title")} description={t("interface.description")}>
      <SettingRow label={t("interface.density")} hint={t("interface.density.hint")}>
        <Segmented
          label={t("interface.density")}
          value={preferences.density}
          options={density}
          onChange={(value) => update({ density: value })}
        />
      </SettingRow>
      <SettingRow label={t("interface.sidebar")} hint={t("interface.sidebar.hint")}>
        <Segmented
          label={t("interface.sidebar")}
          value={preferences.sidebar}
          options={sidebar}
          onChange={(value) => update({ sidebar: value })}
        />
      </SettingRow>
      <SettingRow label={t("interface.sidebarWidth")} hint={t("interface.sidebarWidth.hint")}>
        <Segmented
          label={t("interface.sidebarWidth")}
          value={preferences.sidebarWidth}
          options={sidebarWidth}
          onChange={(value) => update({ sidebarWidth: value })}
        />
      </SettingRow>
      <SettingRow label={t("interface.layout")} hint={t("interface.layout.hint")}>
        <Segmented
          label={t("interface.layout")}
          value={preferences.layout}
          options={layout}
          onChange={(value) => update({ layout: value })}
        />
      </SettingRow>
      <SettingRow label={t("interface.split")} hint={t("interface.split.hint")}>
        <Segmented
          label={t("interface.split")}
          value={preferences.split}
          options={split}
          onChange={(value) => update({ split: value })}
        />
      </SettingRow>
      <SettingRow label={t("interface.contrast")} hint={t("interface.contrast.hint")}>
        <Segmented
          label={t("interface.contrast")}
          value={preferences.contrast}
          options={contrast}
          onChange={(value) => update({ contrast: value })}
        />
      </SettingRow>
      <SettingRow label={t("interface.radius")} hint={t("interface.radius.hint")}>
        <Segmented
          label={t("interface.radius")}
          value={preferences.radius}
          options={radius}
          onChange={(value) => update({ radius: value })}
        />
      </SettingRow>
      <SettingRow label={t("interface.motion")} hint={t("interface.motion.hint")}>
        <Toggle
          label={t("interface.motion")}
          checked={preferences.motion === "on"}
          onChange={(checked) => update({ motion: checked ? "on" : "off" })}
        />
      </SettingRow>
      <SettingRow label={t("interface.stripes")} hint={t("interface.stripes.hint")}>
        <Toggle
          label={t("interface.stripes")}
          checked={preferences.tableStripes}
          onChange={(checked) => update({ tableStripes: checked })}
        />
      </SettingRow>
      <SettingRow label={t("interface.history")} hint={t("interface.history.hint")}>
        <Toggle
          label={t("interface.history")}
          checked={preferences.historyPanel}
          onChange={(checked) => update({ historyPanel: checked })}
        />
      </SettingRow>
    </SettingSection>
  )
}
