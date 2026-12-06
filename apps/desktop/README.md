# Carcaj · desktop shell

Shell de escritorio: **Tauri 2** (Rust) + **React 19 + TypeScript + Vite**.

El crate `carcaj-desktop` (`apps/desktop/src-tauri`) está **fuera** del workspace
del core a propósito. La UI solo puede depender de `carcaj-core`; nunca de
`carcaj-adapters` ni de los motores.

## Qué hace la UI

- Lista, registra y elimina fuentes del catálogo SQLite.
- Busca sobre los metadatos indexados.
- Ejecuta SQL en `DuckDB` con `Ctrl/⌘ + Enter` y un límite de filas.
- Recibe los resultados como **Arrow IPC** binario y los pinta en una tabla.

Los comandos del shell viven en `src-tauri/src/lib.rs` (`core_info`,
`list_sources`, `add_source`, `remove_source`, `search_sources`, `run_query`) y
la capa TS en `src/lib/core.ts`.

## Desarrollo

```bash
pnpm install
pnpm tauri dev
```

El comando `tauri dev` arranca Vite en `http://localhost:1420` y abre la ventana
nativa.

## Antes del primer release

Pendientes intencionales de la fundación:

- [ ] Revisar las capabilities de Tauri al mínimo necesario para cada release.
- [ ] Evaluar `freezePrototype` y otras opciones de hardening del webview.
- [ ] Activar el bundle (`bundle.active`) cuando exista el primer release.
- [ ] Firmar y configurar actualizaciones si se distribuye fuera de la tienda.

La CSP de producción y la de desarrollo ya están configuradas en
`tauri.conf.json`.

Los iconos se generan desde la marca del proyecto:

```bash
# desde la raíz del repo
rsvg-convert -w 1024 -h 1024 assets/carcaj-mark.svg -o assets/carcaj-mark-1024.png
pnpm --dir apps/desktop tauri icon "$PWD/assets/carcaj-mark-1024.png"
```
