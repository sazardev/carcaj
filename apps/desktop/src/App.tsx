import { useEffect, useState } from "react"
import { Navigate, Route, Routes, useNavigate } from "react-router-dom"

import { CommandPalette } from "./components/CommandPalette"
import { UpdateBanner } from "./components/UpdateBanner"
import { PLATFORM } from "./lib/platform"
import { usePreferences } from "./lib/preferences-context"
import { matchesShortcut } from "./lib/shortcuts"
import { NotFoundScreen } from "./screens/NotFoundScreen"
import { SettingsScreen } from "./screens/SettingsScreen"
import { AboutSettings } from "./screens/settings/AboutSettings"
import { AppearanceSettings } from "./screens/settings/AppearanceSettings"
import { SourceSettings } from "./screens/settings/SourceSettings"
import { SourcesSettings } from "./screens/settings/SourcesSettings"
import { WorkspaceScreen } from "./screens/WorkspaceScreen"

export function App() {
  const navigate = useNavigate()
  const { preferences } = usePreferences()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const { openSettings, openPalette } = preferences.keybindings

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (matchesShortcut(openSettings, event, PLATFORM)) {
        event.preventDefault()
        navigate("/settings")
        return
      }
      if (matchesShortcut(openPalette, event, PLATFORM)) {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }

    window.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [navigate, openSettings, openPalette])

  return (
    <>
      <Routes>
        <Route path="/" element={<WorkspaceScreen />} />
        <Route path="/settings" element={<SettingsScreen />}>
          <Route index element={<Navigate to="appearance" replace />} />
          <Route path="appearance" element={<AppearanceSettings />} />
          <Route path="sources" element={<SourcesSettings />} />
          <Route path="sources/:sourceId" element={<SourceSettings />} />
          <Route path="about" element={<AboutSettings />} />
        </Route>
        <Route path="*" element={<NotFoundScreen />} />
      </Routes>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <UpdateBanner />
    </>
  )
}
