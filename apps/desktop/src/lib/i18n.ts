/**
 * Interface translations.
 *
 * Spanish is the source catalogue: every other language is typed against it,
 * so a missing translation is a compile error. Unmigrated strings stay in
 * Spanish until they move into the catalogue.
 */

/** Language choices stored in preferences. */
export const LANGUAGE_VALUES = ["system", "es", "en"] as const
export type LanguageChoice = (typeof LANGUAGE_VALUES)[number]

/** Language actually used to render. */
export type ResolvedLanguage = "es" | "en"

const ES = {
  "settings.title": "Ajustes",
  "settings.back": "Volver",
  "settings.sections": "Secciones de ajustes",
  "settings.section.appearance": "Apariencia",
  "settings.section.sources": "Fuentes",
  "settings.section.about": "Acerca de",
  "appearance.title": "Apariencia",
  "appearance.lede":
    "Personaliza la interfaz. Todo se guarda en este equipo y se aplica al instante.",
  "appearance.reset": "Restablecer apariencia",
  "interface.title": "Interfaz",
  "interface.description": "Densidad, distribución, movimiento y tabla.",
  "interface.density": "Densidad",
  "interface.density.hint": "Espaciado general de la app",
  "interface.density.compact": "Compacta",
  "interface.density.normal": "Normal",
  "interface.density.spacious": "Amplia",
  "interface.sidebar": "Barra lateral",
  "interface.sidebar.hint": "Posición del panel de fuentes",
  "interface.sidebar.left": "Izquierda",
  "interface.sidebar.right": "Derecha",
  "interface.sidebarWidth": "Ancho de la barra",
  "interface.sidebarWidth.hint": "Tamaño del panel de fuentes",
  "interface.sidebarWidth.narrow": "Estrecha",
  "interface.sidebarWidth.normal": "Normal",
  "interface.sidebarWidth.wide": "Amplia",
  "interface.contrast": "Contraste",
  "interface.contrast.hint": "Más peso en textos secundarios",
  "interface.contrast.normal": "Normal",
  "interface.contrast.high": "Alto",
  "interface.radius": "Esquinas",
  "interface.radius.hint": "Radio de paneles y controles",
  "interface.radius.sharp": "Recto",
  "interface.radius.normal": "Normal",
  "interface.radius.soft": "Suave",
  "interface.motion": "Animaciones",
  "interface.motion.hint": "Transiciones suaves al interactuar",
  "interface.stripes": "Filas alternas",
  "interface.stripes.hint": "Fondo sutil en las filas pares de la tabla",
  "language.title": "Idioma",
  "language.description": "Idioma de la interfaz.",
  "language.label": "Idioma",
  "language.system": "Sistema",
  "language.es": "Español",
  "language.en": "English",
  "topbar.settings": "Ajustes",
  "notFound.title": "Esa ruta no existe",
  "notFound.lede": "El enlace puede estar mal escrito o la pantalla ya no existe.",
  "notFound.home": "Volver al inicio",
  "about.title": "Acerca de",
  "about.lede": "Carcaj es local-first: el core corre en tu equipo y la UI solo habla con él.",
  "about.version": "versión",
  "about.flavor": "flavor",
  "about.architecture": "arquitectura",
  "about.sources": "fuentes",
  "theme.title": "Tema",
  "theme.description": "Paletas monocromáticas; el resaltado de SQL y la tabla siguen la misma.",
  "theme.system": "Sistema",
  "theme.paper": "Papel",
  "theme.slate": "Pizarra",
  "theme.ink": "Tinta",
  "theme.graphite": "Grafito",
  "typography.title": "Tipografía",
  "typography.description": "Fuente de la interfaz y tamaño del código y los datos.",
  "typography.uiFont": "Fuente de la interfaz",
  "typography.uiFont.hint": "Geist Sans, Geist Mono o la del sistema",
  "typography.system": "Sistema",
  "typography.codeSize": "Tamaño del código",
  "typography.codeSize.hint": "Editor SQL, tabla y metadatos",
  "typography.small": "Pequeño",
  "typography.normal": "Normal",
  "typography.large": "Grande",
  "typography.wrap": "Ajuste de línea",
  "typography.wrap.hint": "El editor SQL envuelve las líneas largas",
} as const

export type MessageKey = keyof typeof ES

const EN: Record<MessageKey, string> = {
  "settings.title": "Settings",
  "settings.back": "Back",
  "settings.sections": "Settings sections",
  "settings.section.appearance": "Appearance",
  "settings.section.sources": "Sources",
  "settings.section.about": "About",
  "appearance.title": "Appearance",
  "appearance.lede":
    "Customize the interface. Everything is stored on this machine and applied instantly.",
  "appearance.reset": "Reset appearance",
  "interface.title": "Interface",
  "interface.description": "Density, layout, motion and table.",
  "interface.density": "Density",
  "interface.density.hint": "Overall spacing of the app",
  "interface.density.compact": "Compact",
  "interface.density.normal": "Normal",
  "interface.density.spacious": "Spacious",
  "interface.sidebar": "Sidebar",
  "interface.sidebar.hint": "Position of the sources panel",
  "interface.sidebar.left": "Left",
  "interface.sidebar.right": "Right",
  "interface.sidebarWidth": "Sidebar width",
  "interface.sidebarWidth.hint": "Size of the sources panel",
  "interface.sidebarWidth.narrow": "Narrow",
  "interface.sidebarWidth.normal": "Normal",
  "interface.sidebarWidth.wide": "Wide",
  "interface.contrast": "Contrast",
  "interface.contrast.hint": "More weight on secondary text",
  "interface.contrast.normal": "Normal",
  "interface.contrast.high": "High",
  "interface.radius": "Corners",
  "interface.radius.hint": "Radius of panels and controls",
  "interface.radius.sharp": "Sharp",
  "interface.radius.normal": "Normal",
  "interface.radius.soft": "Soft",
  "interface.motion": "Animations",
  "interface.motion.hint": "Smooth transitions while interacting",
  "interface.stripes": "Alternating rows",
  "interface.stripes.hint": "Subtle background on even table rows",
  "language.title": "Language",
  "language.description": "Interface language.",
  "language.label": "Language",
  "language.system": "System",
  "language.es": "Español",
  "language.en": "English",
  "topbar.settings": "Settings",
  "notFound.title": "That route does not exist",
  "notFound.lede": "The link may be misspelled or the screen no longer exists.",
  "notFound.home": "Back to start",
  "about.title": "About",
  "about.lede": "Carcaj is local-first: the core runs on your machine and the UI only talks to it.",
  "about.version": "version",
  "about.flavor": "flavor",
  "about.architecture": "architecture",
  "about.sources": "sources",
  "theme.title": "Theme",
  "theme.description": "Monochrome palettes; SQL highlighting and the table follow the same one.",
  "theme.system": "System",
  "theme.paper": "Paper",
  "theme.slate": "Slate",
  "theme.ink": "Ink",
  "theme.graphite": "Graphite",
  "typography.title": "Typography",
  "typography.description": "Interface font and the size of code and data.",
  "typography.uiFont": "Interface font",
  "typography.uiFont.hint": "Geist Sans, Geist Mono or the system font",
  "typography.system": "System",
  "typography.codeSize": "Code size",
  "typography.codeSize.hint": "SQL editor, table and metadata",
  "typography.small": "Small",
  "typography.normal": "Normal",
  "typography.large": "Large",
  "typography.wrap": "Line wrap",
  "typography.wrap.hint": "The SQL editor wraps long lines",
}

/** Available catalogues, keyed by resolved language. */
export const CATALOGUES: Record<ResolvedLanguage, Record<MessageKey, string>> = { es: ES, en: EN }

/** Resolves a stored choice against the system preference. */
export function resolveLanguage(choice: LanguageChoice, preferred: string): ResolvedLanguage {
  if (choice !== "system") return choice

  return preferred.toLowerCase().startsWith("en") ? "en" : "es"
}

/** Translates a key, interpolating `{name}` placeholders. */
export function translate(
  language: ResolvedLanguage,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const template = CATALOGUES[language][key] ?? ES[key]
  if (params === undefined) return template

  return template.replaceAll(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}
