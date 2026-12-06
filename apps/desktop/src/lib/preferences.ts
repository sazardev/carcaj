import { type ResolvedTheme, resolveTheme, type ThemeChoice } from "./theme"

export const UI_FONT_VALUES = ["sans", "mono", "system"] as const
export type UiFont = (typeof UI_FONT_VALUES)[number]

export const CODE_SIZE_VALUES = ["small", "normal", "large"] as const
export type CodeSize = (typeof CODE_SIZE_VALUES)[number]

export const DENSITY_VALUES = ["compact", "normal", "spacious"] as const
export type Density = (typeof DENSITY_VALUES)[number]

export const SIDEBAR_VALUES = ["left", "right"] as const
export type SidebarPosition = (typeof SIDEBAR_VALUES)[number]

export const SIDEBAR_WIDTH_VALUES = ["narrow", "normal", "wide"] as const
export type SidebarWidth = (typeof SIDEBAR_WIDTH_VALUES)[number]

export const MOTION_VALUES = ["on", "off"] as const
export type MotionPreference = (typeof MOTION_VALUES)[number]

export const CONTRAST_VALUES = ["normal", "high"] as const
export type ContrastPreference = (typeof CONTRAST_VALUES)[number]

export const RADIUS_VALUES = ["normal", "soft", "sharp"] as const
export type RadiusPreference = (typeof RADIUS_VALUES)[number]

export const RUN_SHORTCUT_VALUES = ["mod-enter", "mod-shift-enter", "f5"] as const
export type RunShortcut = (typeof RUN_SHORTCUT_VALUES)[number]

/** CodeMirror key names for each configurable run shortcut. */
export const RUN_SHORTCUT_KEYS: Record<RunShortcut, string> = {
  "mod-enter": "Mod-Enter",
  "mod-shift-enter": "Mod-Shift-Enter",
  f5: "F5",
}

/** Human labels for each configurable run shortcut. */
export const RUN_SHORTCUT_LABELS: Record<RunShortcut, string> = {
  "mod-enter": "Ctrl/⌘ + Enter",
  "mod-shift-enter": "Ctrl/⌘ + Shift + Enter",
  f5: "F5",
}

const THEME_VALUES: readonly ThemeChoice[] = ["system", "paper", "slate", "ink", "graphite"]

export type Preferences = {
  readonly theme: ThemeChoice
  readonly uiFont: UiFont
  readonly codeSize: CodeSize
  readonly density: Density
  readonly sidebar: SidebarPosition
  readonly sidebarWidth: SidebarWidth
  readonly motion: MotionPreference
  readonly contrast: ContrastPreference
  readonly radius: RadiusPreference
  readonly tableStripes: boolean
  readonly editorWrap: boolean
  readonly runShortcut: RunShortcut
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "system",
  uiFont: "sans",
  codeSize: "normal",
  density: "normal",
  sidebar: "left",
  sidebarWidth: "normal",
  motion: "on",
  contrast: "normal",
  radius: "normal",
  tableStripes: false,
  editorWrap: false,
  runShortcut: "mod-enter",
}

const STORAGE_KEY = "carcaj.preferences"
const LEGACY_THEME_KEY = "carcaj.theme"

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback
}

/** Validates untrusted stored data, filling missing or invalid fields. */
export function normalizePreferences(value: unknown): Preferences {
  if (typeof value !== "object" || value === null) {
    return DEFAULT_PREFERENCES
  }

  const record = value as Partial<Record<keyof Preferences, unknown>>

  return {
    theme: pick(record.theme, THEME_VALUES, DEFAULT_PREFERENCES.theme),
    uiFont: pick(record.uiFont, UI_FONT_VALUES, DEFAULT_PREFERENCES.uiFont),
    codeSize: pick(record.codeSize, CODE_SIZE_VALUES, DEFAULT_PREFERENCES.codeSize),
    density: pick(record.density, DENSITY_VALUES, DEFAULT_PREFERENCES.density),
    sidebar: pick(record.sidebar, SIDEBAR_VALUES, DEFAULT_PREFERENCES.sidebar),
    sidebarWidth: pick(record.sidebarWidth, SIDEBAR_WIDTH_VALUES, DEFAULT_PREFERENCES.sidebarWidth),
    motion: pick(record.motion, MOTION_VALUES, DEFAULT_PREFERENCES.motion),
    contrast: pick(record.contrast, CONTRAST_VALUES, DEFAULT_PREFERENCES.contrast),
    radius: pick(record.radius, RADIUS_VALUES, DEFAULT_PREFERENCES.radius),
    tableStripes: pickBoolean(record.tableStripes, DEFAULT_PREFERENCES.tableStripes),
    editorWrap: pickBoolean(record.editorWrap, DEFAULT_PREFERENCES.editorWrap),
    runShortcut: pick(record.runShortcut, RUN_SHORTCUT_VALUES, DEFAULT_PREFERENCES.runShortcut),
  }
}

/** Reads preferences, migrating the legacy theme key on first run. */
export function readPreferences(): Preferences {
  const stored = window.localStorage.getItem(STORAGE_KEY)

  if (stored !== null) {
    let parsed: unknown = null
    try {
      parsed = JSON.parse(stored)
    } catch {
      parsed = null
    }
    if (parsed !== null) {
      return normalizePreferences(parsed)
    }
  }

  const legacyTheme = window.localStorage.getItem(LEGACY_THEME_KEY)
  if (legacyTheme !== null) {
    return normalizePreferences({ theme: legacyTheme })
  }

  return DEFAULT_PREFERENCES
}

/** Persists the full preference set. */
export function storePreferences(preferences: Preferences): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
}

/** Applies preferences to <html> so CSS can react to them. */
export function applyPreferences(preferences: Preferences): ResolvedTheme {
  const root = document.documentElement
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
  const resolvedTheme = resolveTheme(preferences.theme, prefersDark)

  root.setAttribute("data-theme", resolvedTheme)
  root.setAttribute("data-ui-font", preferences.uiFont)
  root.setAttribute("data-code-size", preferences.codeSize)
  root.setAttribute("data-density", preferences.density)
  root.setAttribute("data-sidebar", preferences.sidebar)
  root.setAttribute("data-sidebar-width", preferences.sidebarWidth)
  root.setAttribute("data-motion", preferences.motion)
  root.setAttribute("data-contrast", preferences.contrast)
  root.setAttribute("data-radius", preferences.radius)
  root.setAttribute("data-table-stripes", preferences.tableStripes ? "on" : "off")
  root.setAttribute("data-editor-wrap", preferences.editorWrap ? "on" : "off")

  return resolvedTheme
}
