# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/es/1.1.0/) y SemVer.

## [Unreleased]

## [0.5.2] - 2026-12-09

### Fixed

- Flavor mínimo: `federation` y `query_duckdb` de los adaptadores quedan tras el
  feature `duckdb`, así `cargo check -p carcaj-core --no-default-features`
  vuelve a compilar.

## [0.5.1] - 2026-12-09

### Fixed

- `query.rs` con las claves del contrato IPC documentadas y dentro del límite
  de 400 líneas; formato de `query_duckdb.rs` y exclusión del asset geográfico
  en typos.

## [0.5.0] - 2026-12-09

### Added

- CLI completa: shell interactivo (`carcaj shell`), salida CSV/TSV/Markdown,
  SQL desde archivo o stdin, `--explain`, búsqueda y esquema de fuentes,
  prueba de ubicaciones, volúmenes montados y workspaces `.carcaj`.

## [0.4.0] - 2026-12-08

### Added

- 50 tipos de gráfico 2D/3D: apiladas, WebGL, polar, árbol, red, cascada,
  lollipop, calendario visual y más variantes.
- Interfaz multilingüe (español e inglés) con selector en Ajustes.
- Restauración de la última sesión: pestañas, SQL y límite de filas.
- Instaladores de un comando para Linux y Windows que resuelven las
  dependencias del sistema.

### Changed

- Contrato IPC vigilado por `check-ipc-contract.py` (DTOs y metadatos Arrow).
- Perfilado de columnas en una pasada y río temático sin claves intermedias.

## [0.3.0] - 2026-12-07

### Added

- Las fuentes locales registradas se exponen como vistas SQL con su nombre
  (`SELECT * FROM ventas`) y pueden unirse entre sí.
- Conector SQLite: las tablas de una base SQLite registrada se consultan como
  `fuente.tabla` desde SQL y se unen con el resto de fuentes.
- Autocompletado SQL con las tablas y columnas de cada fuente
  (`tabla.columna`), además del catálogo y el último resultado.
- Botón para probar una fuente antes de registrarla y ver sus tablas y columnas.
- Workspace reproducible `.carcaj`: guarda y abre las fuentes y la consulta
  como archivo versionable en Git.
- Salida JSON y JSONL en la CLI para automatizar y consumir resultados.
- Snippets SQL en el editor (`select_from`, `cte`, `join`, `window`, …).
- Multi-pestaña de consultas: cada pestaña conserva su SQL, límite, resultado y
  error, y la sesión se restaura al volver a abrir la app.
- Servidor MCP (`carcaj mcp`): herramientas para listar/registrar fuentes,
  describir esquemas, ejecutar SQL y consultar la IA local por stdio.
- IA local opcional con Ollama (`carcaj ask`, `carcaj ask --sql`), sin enviar
  datos a la nube.
- Cancelación de la consulta en ejecución desde la UI.
- Extensiones `json` y `parquet` de DuckDB incluidas en el binario.
- Historial y favoritas de consultas en el editor SQL, persistidos en el
  navegador (FR-011).
- Nuevos gráficos: radar, sankey, treemap, sunburst, embudo, gauge, velas,
  paralelas, polar, río temático, mapa mundial y 3D (dispersión, barras y
  superficie) con `echarts-gl` cargado bajo demanda.
- Zoom interactivo (rueda y slider) en series largas para explorar históricos.
- Exportación de gráficos a SVG y de resultados a Parquet; descarga de los datos
  del gráfico en TSV.

### Changed

- Perfilado de columnas en una sola pasada (−54 % con 100k filas), río temático
  sin claves intermedias (−72 %) y rango seguro con millones de valores.

## [0.2.1] - 2026-12-07

### Fixed

- Enlace de `Rstrtmgr` en Windows para el bloqueo de archivos de DuckDB.

## [0.2.0] - 2026-12-06

### Added

- Vista de estadística por columna (cuartiles, mediana, media, desviación) y
  copia del resumen en CSV.
- Exportación de gráficos a PNG y PDF, copia de datos e imagen, y nuevos
  gráficos de caja y heatmap.

## [0.1.0] - 2026-12-06

### Added

- Fundación del proyecto Carcaj.
- UI de escritorio funcional: panel de fuentes, búsqueda, editor SQL y tabla de
  resultados Arrow.
- Catálogo SQLite persistente, consulta `DuckDB` y salida Arrow IPC.
- Shell CLI con subcomandos (`doctor`, `sources`, `query`).
- Flavors por features de Cargo (`minimal`, `memory`, `full`, `custom`).
- Detección de volúmenes montados (discos externos, USB y red) y selector en el
  formulario de fuentes.
- Versionado único (`VERSION` + `scripts/version.sh`), updater automático de
  Tauri y workflow de release.
- Guard rails de arquitectura, tamaño de archivo y secretos.
- Landing pública en `site/` desplegada con GitHub Pages.

### Changed

- Licencia dual `MIT OR Apache-2.0` y documentación de proyecto abierto
  (README, CONTRIBUTING, CODE_OF_CONDUCT, plantillas de issues y PR).
- MSRV a Rust 1.89 y `rusqlite` 0.43 para parchear SQLite
  (`RUSTSEC-2026-0459`, ver ADR-0004).
