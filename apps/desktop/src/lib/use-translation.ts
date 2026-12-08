import { useMemo } from "react"

import { type MessageKey, resolveLanguage, translate } from "./i18n"
import { usePreferences } from "./preferences-context"

export type Translation = {
  readonly language: "es" | "en"
  readonly t: (key: MessageKey, params?: Record<string, string | number>) => string
}

/** Translates messages with the language stored in preferences. */
export function useTranslation(): Translation {
  const { preferences } = usePreferences()
  const language = resolveLanguage(
    preferences.language,
    typeof navigator === "undefined" ? "es" : navigator.language,
  )

  return useMemo(
    () => ({
      language,
      t: (key: MessageKey, params?: Record<string, string | number>) =>
        translate(language, key, params),
    }),
    [language],
  )
}
