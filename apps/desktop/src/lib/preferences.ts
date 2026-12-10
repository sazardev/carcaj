import { LANGUAGE_VALUES, type LanguageChoice, resolveLanguage } from "./i18n"
import { normalizeKeybindings } from "./keybindings"
import { DEFAULT_KEYBINDINGS, type KeyBindings } from "./shortcuts"
import { type ResolvedTheme, resolveTheme, THEME_CHOICES, type ThemeChoice } from "./theme"

export const UI_FONT_VALUES = ["sans", "mono", "system", "custom"] as const
export type UiFont = (typeof UI_FONT_VALUES)[number]

export const CODE_FONT_VALUES = ["geist", "system"] as const
export type CodeFont = (typeof CODE_FONT_VALUES)[number]

export const CODE_SIZE_VALUES = ["small", "normal", "large"] as const
export type CodeSize = (typeof CODE_SIZE_VALUES)[number]

export const UI_SIZE_VALUES = ["small", "normal", "large"] as const
export type UiSize = (typeof UI_SIZE_VALUES)[number]

export const LINE_HEIGHT_VALUES = ["tight", "normal", "relaxed"] as const
export type LineHeight = (typeof LINE_HEIGHT_VALUES)[number]

export const FONT_WEIGHT_VALUES = ["normal", "medium", "semibold"] as const
export type FontWeight = (typeof FONT_WEIGHT_VALUES)[number]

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

export const LAYOUT_VALUES = ["stacked", "split"] as const
export type LayoutMode = (typeof LAYOUT_VALUES)[number]

export const SPLIT_VALUES = ["editor", "even", "results"] as const
export type SplitRatio = (typeof SPLIT_VALUES)[number]

const THEME_VALUES: readonly ThemeChoice[] = THEME_CHOICES.map((option) => option.id)

export type Preferences = {
  readonly theme: ThemeChoice
  readonly language: LanguageChoice
  readonly uiFont: UiFont
  readonly customFont: string
  readonly codeFont: CodeFont
  readonly codeSize: CodeSize
  readonly uiSize: UiSize
  readonly lineHeight: LineHeight
  readonly fontWeight: FontWeight
  readonly density: Density
  readonly sidebar: SidebarPosition
  readonly sidebarWidth: SidebarWidth
  readonly layout: LayoutMode
  readonly split: SplitRatio
  readonly historyPanel: boolean
  readonly motion: MotionPreference
  readonly contrast: ContrastPreference
  readonly radius: RadiusPreference
  readonly tableStripes: boolean
  readonly editorWrap: boolean
  readonly keybindings: KeyBindings
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "system",
  language: "system",
  uiFont: "sans",
  customFont: "",
  codeFont: "geist",
  codeSize: "normal",
  uiSize: "normal",
  lineHeight: "normal",
  fontWeight: "normal",
  density: "normal",
  sidebar: "left",
  sidebarWidth: "normal",
  layout: "stacked",
  split: "even",
  historyPanel: true,
  motion: "on",
  contrast: "normal",
  radius: "normal",
  tableStripes: false,
  editorWrap: false,
  keybindings: DEFAULT_KEYBINDINGS,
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

export const MAX_FONT_NAME = 80

/** Keeps a user-supplied font family name safe to inject into CSS. */
export function normalizeFontName(value: unknown): string {
  if (typeof value !== "string") return ""
  return value
    .replaceAll(/[^\p{L}\p{N} ,_-]/gu, "")
    .replaceAll(/\s+/g, " ")
    .trim()
    .slice(0, MAX_FONT_NAME)
}

/** Validates untrusted stored data, filling missing or invalid fields. */
export function normalizePreferences(value: unknown): Preferences {
  if (typeof value !== "object" || value === null) {
    return DEFAULT_PREFERENCES
  }

  const record = value as Partial<Record<keyof Preferences, unknown>> & {
    readonly runShortcut?: unknown
  }

  return {
    theme: pick(record.theme, THEME_VALUES, DEFAULT_PREFERENCES.theme),
    language: pick(record.language, LANGUAGE_VALUES, DEFAULT_PREFERENCES.language),
    uiFont: pick(record.uiFont, UI_FONT_VALUES, DEFAULT_PREFERENCES.uiFont),
    customFont: normalizeFontName(record.customFont),
    codeFont: pick(record.codeFont, CODE_FONT_VALUES, DEFAULT_PREFERENCES.codeFont),
    codeSize: pick(record.codeSize, CODE_SIZE_VALUES, DEFAULT_PREFERENCES.codeSize),
    uiSize: pick(record.uiSize, UI_SIZE_VALUES, DEFAULT_PREFERENCES.uiSize),
    lineHeight: pick(record.lineHeight, LINE_HEIGHT_VALUES, DEFAULT_PREFERENCES.lineHeight),
    fontWeight: pick(record.fontWeight, FONT_WEIGHT_VALUES, DEFAULT_PREFERENCES.fontWeight),
    density: pick(record.density, DENSITY_VALUES, DEFAULT_PREFERENCES.density),
    sidebar: pick(record.sidebar, SIDEBAR_VALUES, DEFAULT_PREFERENCES.sidebar),
    sidebarWidth: pick(record.sidebarWidth, SIDEBAR_WIDTH_VALUES, DEFAULT_PREFERENCES.sidebarWidth),
    layout: pick(record.layout, LAYOUT_VALUES, DEFAULT_PREFERENCES.layout),
    split: pick(record.split, SPLIT_VALUES, DEFAULT_PREFERENCES.split),
    historyPanel: pickBoolean(record.historyPanel, DEFAULT_PREFERENCES.historyPanel),
    motion: pick(record.motion, MOTION_VALUES, DEFAULT_PREFERENCES.motion),
    contrast: pick(record.contrast, CONTRAST_VALUES, DEFAULT_PREFERENCES.contrast),
    radius: pick(record.radius, RADIUS_VALUES, DEFAULT_PREFERENCES.radius),
    tableStripes: pickBoolean(record.tableStripes, DEFAULT_PREFERENCES.tableStripes),
    editorWrap: pickBoolean(record.editorWrap, DEFAULT_PREFERENCES.editorWrap),
    keybindings: normalizeKeybindings(record.keybindings, record.runShortcut),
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
  root.setAttribute("lang", resolveLanguage(preferences.language, navigator.language))
  root.setAttribute("data-ui-font", preferences.uiFont)
  root.setAttribute("data-code-font", preferences.codeFont)
  root.setAttribute("data-code-size", preferences.codeSize)
  root.setAttribute("data-ui-size", preferences.uiSize)
  root.setAttribute("data-line-height", preferences.lineHeight)
  root.setAttribute("data-font-weight", preferences.fontWeight)
  root.setAttribute("data-density", preferences.density)
  root.setAttribute("data-sidebar", preferences.sidebar)
  root.setAttribute("data-sidebar-width", preferences.sidebarWidth)
  root.setAttribute("data-layout", preferences.layout)
  root.setAttribute("data-split", preferences.split)
  root.setAttribute("data-history", preferences.historyPanel ? "on" : "off")
  root.setAttribute("data-motion", preferences.motion)
  root.setAttribute("data-contrast", preferences.contrast)
  root.setAttribute("data-radius", preferences.radius)
  root.setAttribute("data-table-stripes", preferences.tableStripes ? "on" : "off")
  root.setAttribute("data-editor-wrap", preferences.editorWrap ? "on" : "off")

  const customFont = normalizeFontName(preferences.customFont)

  if (preferences.uiFont === "custom" && customFont !== "") {
    root.style.setProperty("--font", `"${customFont}", ui-sans-serif, system-ui, sans-serif`)
  } else {
    root.style.removeProperty("--font")
  }

  return resolvedTheme
}
