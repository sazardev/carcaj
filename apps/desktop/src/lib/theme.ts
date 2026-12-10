/** Theme identifiers and system light/dark resolution. */
export type ThemeChoice =
  | "system"
  | "paper"
  | "slate"
  | "sand"
  | "moss"
  | "rose"
  | "ink"
  | "graphite"
  | "ocean"
  | "plum"
  | "forest"
  | "solarized-light"
  | "solarized-dark"
  | "gruvbox-dark"
  | "nord"
  | "dracula"
  | "monokai"
  | "one-dark"
  | "tokyo-night"
  | "catppuccin-latte"
  | "catppuccin-mocha"

export type ResolvedTheme = Exclude<ThemeChoice, "system">

export type ThemeOption = {
  readonly id: ThemeChoice
  readonly label: string
}

export const THEME_CHOICES: readonly ThemeOption[] = [
  { id: "system", label: "Sistema" },
  { id: "paper", label: "Paper · claro" },
  { id: "slate", label: "Slate · claro" },
  { id: "sand", label: "Arena · claro" },
  { id: "moss", label: "Musgo · claro" },
  { id: "rose", label: "Rosa · claro" },
  { id: "ink", label: "Ink · oscuro" },
  { id: "graphite", label: "Graphite · oscuro" },
  { id: "ocean", label: "Océano · oscuro" },
  { id: "plum", label: "Ciruela · oscuro" },
  { id: "forest", label: "Bosque · oscuro" },
  { id: "solarized-light", label: "Solarized · claro" },
  { id: "solarized-dark", label: "Solarized · oscuro" },
  { id: "gruvbox-dark", label: "Gruvbox · oscuro" },
  { id: "nord", label: "Nord · oscuro" },
  { id: "dracula", label: "Dracula · oscuro" },
  { id: "monokai", label: "Monokai · oscuro" },
  { id: "one-dark", label: "One Dark · oscuro" },
  { id: "tokyo-night", label: "Tokyo Night · oscuro" },
  { id: "catppuccin-latte", label: "Catppuccin Latte · claro" },
  { id: "catppuccin-mocha", label: "Catppuccin Mocha · oscuro" },
]

/** Resolves a choice to a concrete theme id. */
export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): ResolvedTheme {
  if (choice === "system") {
    return prefersDark ? "ink" : "paper"
  }

  return choice
}
