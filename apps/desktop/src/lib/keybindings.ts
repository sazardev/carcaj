import {
  DEFAULT_KEYBINDINGS,
  isBindableShortcut,
  isReservedShortcut,
  type KeyBindings,
  normalizeShortcut,
  SHORTCUT_DEFINITIONS,
  SHORTCUT_IDS,
  type ShortcutId,
} from "./shortcuts"

function validBinding(value: unknown): string | null {
  if (typeof value !== "string") return null

  const normalized = normalizeShortcut(value)
  if (normalized === null || !isBindableShortcut(normalized)) return null
  if (isReservedShortcut(normalized)) return null

  return normalized
}

/**
 * Validates a stored binding map, fills missing entries with defaults and
 * migrates the legacy `runShortcut` preference when present. Duplicates are
 * resolved in definition order; a later shortcut falls back to its default and,
 * if that is taken too, stays unassigned ("").
 */
export function normalizeKeybindings(value: unknown, legacyRunShortcut?: unknown): KeyBindings {
  const record =
    typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {}
  const result: Record<ShortcutId, string> = { ...DEFAULT_KEYBINDINGS }
  const claimed = new Set<string>()

  for (const id of SHORTCUT_IDS) {
    const stored = record[id]
    const legacy = id === "runQuery" && stored === undefined ? legacyRunShortcut : undefined
    const fallback = SHORTCUT_DEFINITIONS[id].defaultBinding
    const preferred = validBinding(stored) ?? validBinding(legacy) ?? fallback
    const chosen = claimed.has(preferred) ? (claimed.has(fallback) ? "" : fallback) : preferred

    if (chosen !== "") claimed.add(chosen)
    result[id] = chosen
  }

  return result
}
