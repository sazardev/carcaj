import {
  type KeyBindings,
  type Platform,
  physicalShortcut,
  SHORTCUT_IDS,
  type ShortcutId,
} from "./shortcuts"

export type ShortcutConflict = {
  readonly first: ShortcutId
  readonly second: ShortcutId
  readonly binding: string
}

/** Every pair of shortcuts that would fire on the same physical keys. */
export function detectConflicts(
  bindings: KeyBindings,
  platform: Platform,
): readonly ShortcutConflict[] {
  const conflicts: ShortcutConflict[] = []
  const seen = new Map<string, ShortcutId>()

  for (const id of SHORTCUT_IDS) {
    const combo = physicalShortcut(bindings[id], platform)
    if (combo === null) continue

    const previous = seen.get(combo)
    if (previous === undefined) {
      seen.set(combo, id)
    } else {
      conflicts.push({ first: previous, second: id, binding: combo })
    }
  }

  return conflicts
}

/** The other shortcut already using a combination, if any. */
export function findConflict(
  bindings: KeyBindings,
  id: ShortcutId,
  binding: string,
  platform: Platform,
): ShortcutId | null {
  const combo = physicalShortcut(binding, platform)
  if (combo === null) return null

  for (const other of SHORTCUT_IDS) {
    if (other === id) continue
    if (physicalShortcut(bindings[other], platform) === combo) return other
  }

  return null
}
