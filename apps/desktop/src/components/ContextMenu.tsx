import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

import type { MenuItem } from "../lib/menu"

type Props = {
  readonly x: number
  readonly y: number
  readonly label: string
  readonly items: readonly MenuItem[]
  readonly onClose: () => void
}

/** Floating, keyboard-navigable context menu rendered at the pointer. */
export function ContextMenu({ x, y, label, items, onClose }: Props) {
  const menuRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const [position, setPosition] = useState({ x, y })
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null)

  useEffect(() => {
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    return () => {
      restoreRef.current?.focus()
    }
  }, [])

  useLayoutEffect(() => {
    const menu = menuRef.current
    if (menu === null) return

    const rect = menu.getBoundingClientRect()
    const margin = 8
    setPosition({
      x: Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin)),
      y: Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin)),
    })
  }, [x, y])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (
        menuRef.current !== null &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        onClose()
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }

    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)

    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const focusable = Array.from(
        menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
          [],
      )
      if (focusable.length === 0) return

      const index = focusable.indexOf(document.activeElement as HTMLButtonElement)

      if (event.key === "Tab") {
        event.preventDefault()
        const next = event.shiftKey
          ? (index - 1 + focusable.length) % focusable.length
          : (index + 1) % focusable.length
        focusable[next]?.focus()
      } else if (event.key === "ArrowDown") {
        event.preventDefault()
        focusable[(index + 1) % focusable.length]?.focus()
      } else if (event.key === "ArrowUp") {
        event.preventDefault()
        focusable[(index - 1 + focusable.length) % focusable.length]?.focus()
      } else if (event.key === "Home") {
        event.preventDefault()
        focusable[0]?.focus()
      } else if (event.key === "End") {
        event.preventDefault()
        focusable.at(-1)?.focus()
      } else if (event.key === "ArrowRight") {
        const active = document.activeElement
        if (
          active instanceof HTMLButtonElement &&
          active.getAttribute("aria-haspopup") === "menu"
        ) {
          event.preventDefault()
          setOpenSubmenu(active.getAttribute("data-menu-id"))
        }
      } else if (event.key === "ArrowLeft") {
        event.preventDefault()
        setOpenSubmenu(null)
      }
    }

    document.addEventListener("keydown", onKeyDown)

    return () => {
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [])

  const renderItems = (entries: readonly MenuItem[], nested: boolean) => (
    <div
      className={nested ? "context-list nested" : "context-list"}
      role="menu"
      aria-label={nested ? undefined : label}
    >
      {entries.map((item) => (
        <div
          key={item.id}
          role="none"
          className={item.separatorBefore === true ? "context-separator" : undefined}
        >
          {item.children !== undefined ? (
            <>
              <button
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={openSubmenu === item.id}
                data-menu-id={item.id}
                className="context-item"
                onClick={() => {
                  setOpenSubmenu(openSubmenu === item.id ? null : item.id)
                }}
                onMouseEnter={() => {
                  setOpenSubmenu(item.id)
                }}
              >
                <span>{item.label}</span>
                <span className="context-hint">{openSubmenu === item.id ? "▾" : "▸"}</span>
              </button>
              {openSubmenu === item.id ? renderItems(item.children, true) : null}
            </>
          ) : (
            <button
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={item.danger === true ? "context-item danger" : "context-item"}
              onClick={() => {
                item.onSelect?.()
                onClose()
              }}
            >
              <span>{item.label}</span>
              {item.hint !== undefined ? <span className="context-hint">{item.hint}</span> : null}
            </button>
          )}
        </div>
      ))}
    </div>
  )

  return createPortal(
    <div ref={menuRef} className="context-menu" style={{ left: position.x, top: position.y }}>
      {renderItems(items, false)}
    </div>,
    document.body,
  )
}
