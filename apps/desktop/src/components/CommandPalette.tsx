import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate } from "react-router-dom"
import { PLATFORM } from "../lib/platform"
import { usePreferences } from "../lib/preferences-context"
import { formatShortcut } from "../lib/shortcuts"
import { THEME_CHOICES } from "../lib/theme"

type Command = {
  readonly id: string
  readonly label: string
  readonly hint?: string
  readonly group: string
  readonly keywords?: string
  readonly run: () => void
}

type Props = {
  readonly open: boolean
  readonly onClose: () => void
}

const MAX_RESULTS = 40

/** Keyboard-first command palette (Ctrl/⌘ + K). */
export function CommandPalette({ open, onClose }: Props) {
  const navigate = useNavigate()
  const { preferences, update } = usePreferences()
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const paletteRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)

  const commands = useMemo<Command[]>(() => {
    const go = (path: string, label: string, hint?: string): Command => ({
      id: `go-${path}`,
      label,
      group: "Navegación",
      ...(hint === undefined ? {} : { hint }),
      run: () => {
        navigate(path)
        onClose()
      },
    })

    return [
      go("/", "Ir al workspace", "/"),
      go(
        "/settings",
        "Abrir ajustes",
        formatShortcut(preferences.keybindings.openSettings, PLATFORM),
      ),
      go("/settings/appearance", "Ajustes · Apariencia"),
      go("/settings/sources", "Ajustes · Fuentes"),
      go("/settings/about", "Ajustes · Acerca de"),
      ...THEME_CHOICES.map((option) => ({
        id: `theme-${option.id}`,
        label: `Tema: ${option.label}`,
        group: "Apariencia",
        keywords: "theme tema color paleta",
        ...(preferences.theme === option.id ? { hint: "activo" } : {}),
        run: () => {
          update({ theme: option.id })
          onClose()
        },
      })),
    ]
  }, [navigate, onClose, preferences.theme, preferences.keybindings.openSettings, update])

  const needle = query.trim().toLowerCase()
  const visible = useMemo(
    () =>
      commands
        .filter((command) =>
          `${command.group} ${command.label} ${command.keywords ?? ""}`
            .toLowerCase()
            .includes(needle),
        )
        .slice(0, MAX_RESULTS),
    [commands, needle],
  )
  const activeCommand = visible[Math.min(active, Math.max(visible.length - 1, 0))]

  useEffect(() => {
    if (!open) return

    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setQuery("")
    setActive(0)
    inputRef.current?.focus()

    return () => {
      restoreRef.current?.focus()
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (
        paletteRef.current !== null &&
        event.target instanceof Node &&
        !paletteRef.current.contains(event.target)
      ) {
        onClose()
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        onClose()
      } else if (event.key === "Tab") {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)

    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="palette-backdrop">
      <div
        ref={paletteRef}
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos"
      >
        <input
          ref={inputRef}
          className="palette-input"
          value={query}
          placeholder="Buscar comandos, pantallas, temas…"
          aria-label="Buscar comandos"
          role="combobox"
          aria-expanded={true}
          aria-controls="palette-list"
          aria-autocomplete="list"
          aria-activedescendant={
            activeCommand === undefined ? undefined : `palette-${activeCommand.id}`
          }
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && visible.length > 0) {
              event.preventDefault()
              setActive((index) => (index + 1) % visible.length)
            } else if (event.key === "ArrowUp" && visible.length > 0) {
              event.preventDefault()
              setActive((index) => (index - 1 + visible.length) % visible.length)
            } else if (event.key === "Enter") {
              event.preventDefault()
              activeCommand?.run()
            }
          }}
        />

        <div id="palette-list" className="palette-list" role="listbox" aria-label="Comandos">
          {visible.map((command, index) => (
            <div
              key={command.id}
              id={`palette-${command.id}`}
              role="option"
              tabIndex={-1}
              aria-selected={index === active}
              className={index === active ? "palette-item active" : "palette-item"}
              onMouseEnter={() => {
                setActive(index)
              }}
              onClick={() => {
                command.run()
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault()
                  command.run()
                }
              }}
            >
              <span className="palette-group">{command.group}</span>
              <span className="palette-label">{command.label}</span>
              {command.hint !== undefined ? (
                <span className="palette-hint">{command.hint}</span>
              ) : null}
            </div>
          ))}
          {visible.length === 0 ? <div className="palette-empty">Sin resultados</div> : null}
        </div>

        <footer className="palette-footer">
          <span>↑↓ navegar</span>
          <span>↵ abrir</span>
          <span>esc cerrar</span>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
