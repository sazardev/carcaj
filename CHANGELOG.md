# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/es/1.1.0/) y SemVer.

## [Unreleased]

### Added

- UI de escritorio funcional: panel de fuentes, búsqueda, editor SQL y tabla de
  resultados Arrow.
- Catálogo SQLite persistente, consulta `DuckDB` y salida Arrow IPC.
- Shell CLI con subcomandos (`doctor`, `sources`, `query`).
- Flavors por features de Cargo (`minimal`, `memory`, `full`, `custom`).
- Guard rails de arquitectura, tamaño de archivo y secretos.

### Changed

- MSRV a Rust 1.89 y `rusqlite` 0.43 para parchear SQLite
  (`RUSTSEC-2026-0459`, ver ADR-0004).

## [0.1.0] - 2026-12-06

### Added

- Fundación del proyecto Carcaj.
