# Carcaj · desktop shell

Shell de escritorio: **Tauri 2** (Rust) + **React 19 + TypeScript + Vite**.

Este crate está **fuera** del workspace del core a propósito. La UI solo puede
depender de `carcaj-core`; nunca de `carcaj-adapters` ni de los motores.

## Desarrollo

```bash
pnpm install
pnpm tauri dev
```

El comando `tauri dev` arranca Vite en `http://localhost:1420` y abre la ventana
nativa.

## Antes del primer release

Pendientes intencionales de la fundación:

- [ ] Endurecer la CSP (`tauri.conf.json` hoy tiene `csp: null`).
- [ ] Activar el bundle (`bundle.active`) cuando exista el primer release.
- [ ] Firmar y configurar actualizaciones si se distribuye fuera de la tienda.
- [ ] Añadir la capability mínima para cada plugin que se use.

Los iconos se generan desde la marca del proyecto:

```bash
rsvg-convert -w 1024 -h 1024 assets/carcaj-mark.svg -o assets/carcaj-mark-1024.png
pnpm --dir apps/desktop tauri icon ../../assets/carcaj-mark-1024.png
```
