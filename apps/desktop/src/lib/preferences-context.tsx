import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"

import {
  applyPreferences,
  DEFAULT_PREFERENCES,
  type Preferences,
  readPreferences,
  storePreferences,
} from "./preferences"
import { type ResolvedTheme, resolveTheme } from "./theme"

type PreferencesContextValue = {
  readonly preferences: Preferences
  readonly resolvedTheme: ResolvedTheme
  readonly update: (patch: Partial<Preferences>) => void
  readonly reset: () => void
  readonly resetShortcuts: () => void
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

export function PreferencesProvider({ children }: { readonly children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(() => readPreferences())
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(preferences.theme, window.matchMedia("(prefers-color-scheme: dark)").matches),
  )

  useEffect(() => {
    setResolvedTheme(applyPreferences(preferences))
    storePreferences(preferences)

    if (preferences.theme !== "system") return

    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const listener = () => {
      setResolvedTheme(applyPreferences(preferences))
    }
    media.addEventListener("change", listener)

    return () => {
      media.removeEventListener("change", listener)
    }
  }, [preferences])

  const update = useCallback((patch: Partial<Preferences>) => {
    setPreferences((current) => ({ ...current, ...patch }))
  }, [])

  const reset = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES)
  }, [])

  const resetShortcuts = useCallback(() => {
    setPreferences((current) => ({ ...current, keybindings: DEFAULT_PREFERENCES.keybindings }))
  }, [])

  const value = useMemo(
    () => ({ preferences, resolvedTheme, update, reset, resetShortcuts }),
    [preferences, resolvedTheme, update, reset, resetShortcuts],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences(): PreferencesContextValue {
  const value = useContext(PreferencesContext)

  if (value === null) {
    throw new Error("usePreferences must be used inside PreferencesProvider")
  }

  return value
}
