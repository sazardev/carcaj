# ADR-0002 · Clean Architecture y separación core/UI

- **Estado:** aceptado
- **Fecha:** 2026-12-06
- **Contexto:** Carcaj será una app de escritorio, pero el motor de datos debe
  poder ejecutarse sin UI (CLI, daemon, tests, servidor embebido). Además, el
  producto prioriza velocidad y mantenibilidad a largo plazo.
- **Decisión:**
  1. Un workspace de Cargo con capas explícitas: `carcaj-domain`,
     `carcaj-application`, `carcaj-adapters`, `carcaj-core`.
  2. La regla de dependencias apunta hacia dentro: la UI y los shells solo
     dependen de `carcaj-core`; el dominio no depende de nada.
  3. `src-tauri` queda **fuera** del workspace de Cargo para que Tauri no pueda
     contaminar el grafo del core.
  4. Se aplican SOLID: puertos pequeños, implementaciones inyectadas y un
     composition root único.
- **Consecuencias:**
  - Más crates y algo de boilerplate de traits.
  - Se puede compilar, testear y distribuir el core sin Node ni Tauri.
  - La UI se puede reemplazar (otra webview, un servidor, un CLI) sin tocar el
    dominio.
- **Alternativas:** un monolito Rust con módulos (rápido al inicio, difícil de
  separar después) o un backend Python (peor distribución y rendimiento).
