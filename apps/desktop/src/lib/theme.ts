/** Theme identifiers and system light/dark resolution. */
export type ThemeChoice = "system" | "paper" | "slate" | "ink" | "graphite"

export type ResolvedTheme = Exclude<ThemeChoice, "system">

export type ThemeOption = {
  readonly id: ThemeChoice
  readonly label: string
}

export const THEME_CHOICES: readonly ThemeOption[] = [
  { id: "system", label: "Sistema" },
  { id: "paper", label: "Paper · claro" },
  { id: "slate", label: "Slate · claro" },
  { id: "ink", label: "Ink · oscuro" },
  { id: "graphite", label: "Graphite · oscuro" },
]

/** Resolves a choice to a concrete theme id. */
export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): ResolvedTheme {
  if (choice === "system") {
    return prefersDark ? "ink" : "paper"
  }

  return choice
}
