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

import { EN } from "./messages-en"
import { ES, type MessageKey } from "./messages-es"

export type { MessageKey }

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
