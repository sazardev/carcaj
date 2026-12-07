import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const host = process.env["TAURI_DEV_HOST"]

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Tauri owns the terminal output.
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    ...(host ? { hmr: { protocol: "ws" as const, host, port: 1421 } } : {}),
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  envPrefix: ["VITE_", "TAURI_ENV_"],
  build: {
    // Tauri uses the webview of each platform.
    target: process.env["TAURI_ENV_PLATFORM"] === "windows" ? "chrome105" : "safari13",
    minify: process.env["TAURI_ENV_DEBUG"] ? false : "esbuild",
    sourcemap: Boolean(process.env["TAURI_ENV_DEBUG"]),
    // ECharts + ECharts GL are the largest vendor chunks and are lazy-loaded with ChartPanel.
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const file = id.replaceAll("\\", "/")

          if (file.includes("/node_modules/echarts/") || file.includes("/node_modules/zrender/")) {
            return "charts"
          }
          if (file.includes("/node_modules/apache-arrow/")) {
            return "arrow"
          }
          if (
            file.includes("/node_modules/@codemirror/") ||
            file.includes("/node_modules/@lezer/") ||
            file.includes("/node_modules/@uiw/")
          ) {
            return "editor"
          }

          return undefined
        },
      },
    },
  },
})
