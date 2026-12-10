import "@fontsource-variable/geist"
import "@fontsource-variable/geist-mono"

import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { HashRouter } from "react-router-dom"

import { App } from "./App"
import "./styles/themes.css"
import "./styles/themes-community.css"
import "./styles/tokens.css"
import "./styles/layout.css"
import "./styles/components.css"
import "./styles/table.css"
import "./styles/grid.css"
import "./styles/result.css"
import "./styles/context-menu.css"
import "./styles/command-palette.css"
import "./styles/editor.css"
import "./styles/query-history.css"
import "./styles/updater.css"
import "./styles/preferences.css"
import "./styles/settings.css"
import "./styles/settings-controls.css"
import { applyPreferences, readPreferences } from "./lib/preferences"
import { PreferencesProvider } from "./lib/preferences-context"

applyPreferences(readPreferences())

const container = document.getElementById("root")

if (!container) {
  throw new Error("Root element #root not found")
}

createRoot(container).render(
  <StrictMode>
    <PreferencesProvider>
      <HashRouter>
        <App />
      </HashRouter>
    </PreferencesProvider>
  </StrictMode>,
)
