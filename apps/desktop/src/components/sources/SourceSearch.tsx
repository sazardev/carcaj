import { useEffect, useRef } from "react"

import { PLATFORM } from "../../lib/platform"
import { usePreferences } from "../../lib/preferences-context"
import { matchesShortcut } from "../../lib/shortcuts"

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false

  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  )
}

type Props = {
  readonly search: string
  readonly disabled: boolean
  readonly error: string | null
  readonly onSearch: (value: string) => void
}

/** Source search box with its configurable focus shortcut. */
export function SourceSearch({ search, disabled, error, onSearch }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { preferences } = usePreferences()
  const focusSearchBinding = preferences.keybindings.focusSearch

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!matchesShortcut(focusSearchBinding, event, PLATFORM)) return
      if (isTypingTarget(event.target)) return

      event.preventDefault()
      inputRef.current?.focus()
    }

    window.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [focusSearchBinding])

  return (
    <>
      <div className="search">
        <input
          ref={inputRef}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Buscar fuentes…"
          aria-label="Buscar fuentes"
          disabled={disabled}
        />
        {search !== "" ? (
          <button
            type="button"
            className="icon-button"
            onClick={() => onSearch("")}
            aria-label="Limpiar búsqueda"
          >
            ×
          </button>
        ) : null}
      </div>
      {error !== null ? (
        <p className="alert" role="alert">
          {error}
        </p>
      ) : null}
    </>
  )
}
