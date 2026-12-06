# ADR-0003 · Arrow IPC como frontera de datos

- **Estado:** aceptado
- **Fecha:** 2026-12-06
- **Contexto:** La UI y el core intercambiarán tablas de resultados. JSON fila
  a fila es fácil de depurar pero caro en CPU, memoria y latencia; con
  datasets grandes mata la interactividad.
- **Decisión:** el formato canónico de datos en memoria y en tránsito es
  **Apache Arrow**. La frontera core ⇄ UI usa **Arrow IPC** (bytes + esquema),
  con un número de versión de contrato.
- **Consecuencias:**
  - DuckDB, Polars y Arrow comparten representación columnar sin copias
    innecesarias.
  - La UI necesita `apache-arrow` JS y un grid que consuma columnas.
  - El dominio no depende de Arrow en la fundación: solo la capa de aplicación
    y los DTOs de frontera lo usan cuando lleguen las consultas.
  - Depurar el payload requiere herramientas Arrow, no `console.log`.
- **Alternativas:** JSON (simple, lento), CSV (lento y sin tipos), Protobuf
  (bueno para control, malo para datos columnar), MessagePack (mejor que JSON,
  pero sigue siendo fila a fila).
