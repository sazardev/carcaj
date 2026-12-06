import { useEffect } from "react"
import { Navigate, Route, Routes, useNavigate } from "react-router-dom"

import { NotFoundScreen } from "./screens/NotFoundScreen"
import { SettingsScreen } from "./screens/SettingsScreen"
import { AboutSettings } from "./screens/settings/AboutSettings"
import { AppearanceSettings } from "./screens/settings/AppearanceSettings"
import { SourceSettings } from "./screens/settings/SourceSettings"
import { SourcesSettings } from "./screens/settings/SourcesSettings"
import { WorkspaceScreen } from "./screens/WorkspaceScreen"

export function App() {
  const navigate = useNavigate()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === ",") {
        event.preventDefault()
        navigate("/settings")
      }
    }

    window.addEventListener("keydown", onKeyDown)

    return () => {
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [navigate])

  return (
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
  )
}
