# ADR-0004 · MSRV 1.89 para parchear SQLite

- **Estado:** aceptado
- **Fecha:** 2026-12-06
- **Contexto:** `cargo-deny` detectó `RUSTSEC-2026-0459` en `libsqlite3-sys`
  0.38 (SQLite < 3.54). El catálogo SQLite es una pieza central del producto.
  La versión parcheada llega con `rusqlite` 0.43, que declara Rust 1.89.
- **Decisión:** subir la MSRV de 1.85 a 1.89, actualizar `rusqlite` a 0.43 y
  mantener `duckdb` 1.4.5 (su API está fijada por el adaptador). Los avisos
  transitivos sin parche (`chrono` sin mantenimiento y `zip` de build) quedan
  documentados en `deny.toml` y `.cargo/audit.toml`.
- **Consecuencias:**
  - Se requiere toolchain >= 1.89; `rust-toolchain.toml` sigue en `stable`.
  - Se cierra la CVE del SQLite bundled.
  - Subir de nuevo la MSRV exige otro ADR y una entrada en `CHANGELOG.md`.
- **Alternativas:** usar el SQLite del sistema (dependencia del entorno) o
  ignorar la CVE (inaceptable).
