/**
 * Configurable desktop shortcuts.
 *
 * Pure module: no window, navigator or document access, so it can be tested in
 * node and reused by every UI piece.
 */

export const SHORTCUT_IDS = ["runQuery", "openSettings", "openPalette", "focusSearch"] as const

export type ShortcutId = (typeof SHORTCUT_IDS)[number]

export type Platform = "macos" | "windows" | "linux"

export type ShortcutModifier = "mod" | "ctrl" | "alt" | "shift"

export type ParsedShortcut = {
  readonly key: string
  readonly modifiers: readonly ShortcutModifier[]
}

/** One combination per configurable action. An empty string means unassigned. */
export type KeyBindings = Record<ShortcutId, string>

export type ShortcutDefinition = {
  readonly id: ShortcutId
  readonly label: string
  readonly description: string
  readonly defaultBinding: string
}

export const SHORTCUT_DEFINITIONS: Record<ShortcutId, ShortcutDefinition> = {
  runQuery: {
    id: "runQuery",
    label: "Ejecutar consulta",
    description: "Ejecuta el SQL del editor.",
    defaultBinding: "mod+enter",
  },
  openSettings: {
    id: "openSettings",
    label: "Abrir ajustes",
    description: "Abre la pantalla de ajustes.",
    defaultBinding: "mod+,",
  },
  openPalette: {
    id: "openPalette",
    label: "Paleta de comandos",
    description: "Abre o cierra la paleta de comandos.",
    defaultBinding: "mod+k",
  },
  focusSearch: {
    id: "focusSearch",
    label: "Buscar fuentes",
    description: "Enfoca la búsqueda de fuentes.",
    defaultBinding: "mod+f",
  },
}

export const DEFAULT_KEYBINDINGS: KeyBindings = {
  runQuery: SHORTCUT_DEFINITIONS.runQuery.defaultBinding,
  openSettings: SHORTCUT_DEFINITIONS.openSettings.defaultBinding,
  openPalette: SHORTCUT_DEFINITIONS.openPalette.defaultBinding,
  focusSearch: SHORTCUT_DEFINITIONS.focusSearch.defaultBinding,
}

/** Keyboard event data needed to match or capture a shortcut. */
export type ShortcutEvent = {
  readonly key: string
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly altKey: boolean
  readonly shiftKey: boolean
}

const MODIFIER_ORDER: readonly ShortcutModifier[] = ["mod", "ctrl", "alt", "shift"]

const MODIFIER_ALIASES: Record<string, ShortcutModifier> = {
  mod: "mod",
  cmd: "mod",
  command: "mod",
  meta: "mod",
  super: "mod",
  win: "mod",
  windows: "mod",
  "⌘": "mod",
  "⊞": "mod",
  ctrl: "ctrl",
  control: "ctrl",
  "⌃": "ctrl",
  alt: "alt",
  option: "alt",
  opt: "alt",
  "⌥": "alt",
  shift: "shift",
  "⇧": "shift",
}

const KEY_ALIASES: Record<string, string> = {
  return: "enter",
  esc: "escape",
  spacebar: "space",
  " ": "space",
  del: "delete",
  ins: "insert",
  up: "arrowup",
  down: "arrowdown",
  left: "arrowleft",
  right: "arrowright",
  pgup: "pageup",
  pgdn: "pagedown",
}

const NAMED_KEYS = new Set([
  "enter",
  "escape",
  "tab",
  "space",
  "backspace",
  "delete",
  "insert",
  "home",
  "end",
  "pageup",
  "pagedown",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
])

/** Keys that never become a binding on their own: they are modifiers. */
const MODIFIER_KEYS = new Set(["shift", "control", "alt", "meta", "altgraph", "capslock", "os"])

/** Combos owned by the grid or the editor: they must stay untouched. */
const RESERVED_BINDINGS = new Set([
  "mod+c",
  "ctrl+c",
  "mod+a",
  "ctrl+a",
  "mod+v",
  "ctrl+v",
  "mod+x",
  "ctrl+x",
  "mod+z",
  "ctrl+z",
  "mod+shift+z",
  "ctrl+shift+z",
  "mod+y",
  "ctrl+y",
])

/** Detects the desktop platform from a user agent string. */
export function platformFromUserAgent(userAgent: string): Platform {
  if (/mac|iphone|ipad|ipod/i.test(userAgent)) return "macos"
  if (/windows/i.test(userAgent)) return "windows"
  return "linux"
}

function isFunctionKey(key: string): boolean {
  return /^f([1-9]|1[0-2])$/.test(key)
}

function isNamedKey(key: string): boolean {
  return NAMED_KEYS.has(key) || isFunctionKey(key)
}

function isSingleCharacterKey(key: string): boolean {
  return [...key].length === 1 && key !== "+" && key !== "-"
}

/** Parses "mod+shift+k", "Ctrl-Enter" or "⌘+⇧+K" into a canonical structure. */
export function parseShortcut(value: string): ParsedShortcut | null {
  const parts = value
    .trim()
    .toLowerCase()
    .split(/[+-]/)
    .map((part) => part.trim())
    .filter((part) => part !== "")

  if (parts.length === 0) return null

  const modifiers = new Set<ShortcutModifier>()
  let key: string | null = null

  for (const part of parts) {
    const modifier = MODIFIER_ALIASES[part]
    if (modifier !== undefined) {
      modifiers.add(modifier)
      continue
    }
    if (key !== null) return null
    key = KEY_ALIASES[part] ?? part
  }

  if (key === null || !(isNamedKey(key) || isSingleCharacterKey(key))) return null

  return {
    key,
    modifiers: MODIFIER_ORDER.filter((modifier) => modifiers.has(modifier)),
  }
}

/** Canonical form of a combination, or null when it cannot be parsed. */
export function normalizeShortcut(value: string): string | null {
  const parsed = parseShortcut(value)
  if (parsed === null) return null

  return [...parsed.modifiers, parsed.key].join("+")
}

/** True when a combination is safe to assign: a modifier, or a function key. */
export function isBindableShortcut(value: string): boolean {
  const parsed = parseShortcut(value)
  if (parsed === null) return false

  return parsed.modifiers.length > 0 || isFunctionKey(parsed.key)
}

/** True for combos that belong to copy, select all, paste, undo or cut. */
export function isReservedShortcut(value: string): boolean {
  const normalized = normalizeShortcut(value)

  return normalized !== null && RESERVED_BINDINGS.has(normalized)
}

/** True while the user is only holding a modifier (nothing to capture yet). */
export function isModifierOnlyKey(key: string): boolean {
  return MODIFIER_KEYS.has(key.toLowerCase())
}

const MAC_MODIFIER_SYMBOLS: Record<ShortcutModifier, string> = {
  mod: "⌘",
  ctrl: "⌃",
  alt: "⌥",
  shift: "⇧",
}

const OTHER_MODIFIER_LABELS: Record<ShortcutModifier, string> = {
  mod: "Ctrl",
  ctrl: "Ctrl",
  alt: "Alt",
  shift: "Shift",
}

const KEY_LABELS: Record<string, string> = {
  enter: "Enter",
  escape: "Esc",
  tab: "Tab",
  space: "Espacio",
  backspace: "Retroceso",
  delete: "Supr",
  insert: "Insert",
  home: "Inicio",
  end: "Fin",
  pageup: "Re Pág",
  pagedown: "Av Pág",
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
}

/** Human label, with ⌘ on macOS and Ctrl on Linux/Windows. */
export function formatShortcut(value: string, platform: Platform): string {
  if (value.trim() === "") return "Sin asignar"

  const parsed = parseShortcut(value)
  if (parsed === null) return value

  const modifiers = parsed.modifiers.map((modifier) =>
    platform === "macos" ? MAC_MODIFIER_SYMBOLS[modifier] : OTHER_MODIFIER_LABELS[modifier],
  )
  const key = KEY_LABELS[parsed.key] ?? parsed.key.toUpperCase()

  return [...modifiers, key].join(" + ")
}

function eventKey(key: string): string {
  const lower = key.toLowerCase()

  return lower === " " ? "space" : lower
}

type ExpectedModifiers = {
  readonly ctrl: boolean
  readonly meta: boolean
  readonly alt: boolean
  readonly shift: boolean
}

function expectedModifiers(
  modifiers: readonly ShortcutModifier[],
  platform: Platform,
): ExpectedModifiers {
  const set = new Set(modifiers)
  const modIsMeta = platform === "macos"

  return {
    ctrl: set.has("ctrl") || (set.has("mod") && !modIsMeta),
    meta: set.has("mod") && modIsMeta,
    alt: set.has("alt"),
    shift: set.has("shift"),
  }
}

/** True when a keyboard event matches a binding exactly. */
export function matchesShortcut(value: string, event: ShortcutEvent, platform: Platform): boolean {
  const parsed = parseShortcut(value)
  if (parsed === null || eventKey(event.key) !== parsed.key) return false

  const expected = expectedModifiers(parsed.modifiers, platform)

  return (
    event.ctrlKey === expected.ctrl &&
    event.metaKey === expected.meta &&
    event.altKey === expected.alt &&
    event.shiftKey === expected.shift
  )
}

/**
 * Captures a keyboard event as a canonical binding (mod is the platform
 * primary modifier). Returns null for modifier-only or unsupported keys.
 */
export function bindingFromEvent(event: ShortcutEvent, platform: Platform): string | null {
  if (isModifierOnlyKey(event.key)) return null
  if (platform !== "macos" && event.metaKey) return null

  const modifiers: ShortcutModifier[] = []
  if (platform === "macos") {
    if (event.ctrlKey) modifiers.push("ctrl")
    if (event.metaKey) modifiers.push("mod")
  } else if (event.ctrlKey) {
    modifiers.push("mod")
  }
  if (event.altKey) modifiers.push("alt")
  if (event.shiftKey) modifiers.push("shift")

  return normalizeShortcut([...modifiers, eventKey(event.key)].join("+"))
}

/**
 * Canonical physical combination for a platform: `mod` expands to ctrl on
 * Linux/Windows and to meta on macOS. Used to compare bindings that look
 * different but press the same keys.
 */
export function physicalShortcut(value: string, platform: Platform): string | null {
  const parsed = parseShortcut(value)
  if (parsed === null) return null

  const expected = expectedModifiers(parsed.modifiers, platform)
  const parts = [
    expected.ctrl ? "ctrl" : "",
    expected.meta ? "meta" : "",
    expected.alt ? "alt" : "",
    expected.shift ? "shift" : "",
  ].filter((part) => part !== "")

  return [...parts, parsed.key].join("+")
}
