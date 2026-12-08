import { useEffect, useState } from "react"

import { SettingRow } from "../../../components/settings/SettingRow"
import { SettingSection } from "../../../components/settings/SettingSection"
import { PLATFORM } from "../../../lib/platform"
import { usePreferences } from "../../../lib/preferences-context"
import { findConflict } from "../../../lib/shortcut-conflicts"
import {
  bindingFromEvent,
  DEFAULT_KEYBINDINGS,
  formatShortcut,
  isBindableShortcut,
  isModifierOnlyKey,
  isReservedShortcut,
  SHORTCUT_DEFINITIONS,
  SHORTCUT_IDS,
  type ShortcutId,
} from "../../../lib/shortcuts"
import { useTranslation } from "../../../lib/use-translation"

type RecordingCallbacks = {
  readonly onCancel: () => void
  readonly onInvalid: (message: string) => void
  readonly onReset: () => void
  readonly onSave: (binding: string) => void
}

type ShortcutRowProps = RecordingCallbacks & {
  readonly id: ShortcutId
  readonly binding: string
  readonly recording: boolean
  readonly onStart: () => void
}

function ShortcutRow({
  id,
  binding,
  recording,
  onCancel,
  onInvalid,
  onReset,
  onSave,
  onStart,
}: ShortcutRowProps) {
  const definition = SHORTCUT_DEFINITIONS[id]
  const { t } = useTranslation()

  useEffect(() => {
    if (!recording) return

    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopPropagation()

      if (event.key === "Escape") {
        onCancel()
        return
      }
      if (event.key === "Backspace") {
        onReset()
        return
      }
      if (isModifierOnlyKey(event.key)) return

      const next = bindingFromEvent(event, PLATFORM)
      if (next === null) {
        onInvalid(t("shortcuts.invalidKey"))
        return
      }
      if (!isBindableShortcut(next)) {
        onInvalid(t("shortcuts.needsModifier"))
        return
      }
      if (isReservedShortcut(next)) {
        onInvalid(t("shortcuts.reserved"))
        return
      }

      onSave(next)
    }

    window.addEventListener("keydown", onKeyDown, true)

    return () => {
      window.removeEventListener("keydown", onKeyDown, true)
    }
  }, [recording, onCancel, onInvalid, onReset, onSave, t])

  return (
    <SettingRow
      label={definition.label}
      hint={recording ? t("shortcuts.recordingHint") : definition.description}
    >
      <div className="shortcut-controls">
        <kbd className={recording ? "shortcut-capture recording" : "shortcut-capture"}>
          {recording ? t("shortcuts.pressKeys") : formatShortcut(binding, PLATFORM)}
        </kbd>
        <button
          type="button"
          className={recording ? "button small" : "button ghost small"}
          onClick={recording ? onCancel : onStart}
        >
          {recording ? t("shortcuts.cancel") : t("shortcuts.record")}
        </button>
      </div>
    </SettingRow>
  )
}

export function ShortcutSection() {
  const { preferences, update, resetShortcuts } = usePreferences()
  const { t } = useTranslation()
  const [recording, setRecording] = useState<ShortcutId | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const bindings = preferences.keybindings

  const save = (id: ShortcutId, binding: string): boolean => {
    const conflict = findConflict(bindings, id, binding, PLATFORM)
    if (conflict !== null) {
      setNotice(
        t("shortcuts.conflict", {
          binding: formatShortcut(binding, PLATFORM),
          action: SHORTCUT_DEFINITIONS[conflict].label,
        }),
      )
      return false
    }

    update({ keybindings: { ...bindings, [id]: binding } })
    setNotice(null)
    return true
  }

  return (
    <SettingSection title={t("shortcuts.title")} description={t("shortcuts.description")}>
      {SHORTCUT_IDS.map((id) => (
        <ShortcutRow
          key={id}
          id={id}
          binding={bindings[id]}
          recording={recording === id}
          onStart={() => {
            setRecording(id)
            setNotice(null)
          }}
          onCancel={() => setRecording(null)}
          onInvalid={(message) => setNotice(message)}
          onReset={() => {
            if (save(id, DEFAULT_KEYBINDINGS[id])) setRecording(null)
          }}
          onSave={(binding) => {
            if (save(id, binding)) setRecording(null)
          }}
        />
      ))}
      {notice !== null ? (
        <p className="shortcut-notice" role="status">
          {notice}
        </p>
      ) : null}
      <div className="shortcut-actions">
        <button
          type="button"
          className="button ghost small"
          onClick={() => {
            resetShortcuts()
            setRecording(null)
            setNotice(null)
          }}
        >
          {t("shortcuts.reset")}
        </button>
      </div>
    </SettingSection>
  )
}
