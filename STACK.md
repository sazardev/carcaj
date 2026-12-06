# STACK · Carcaj

Este documento fija **con qué** se construye Carcaj y **por qué**. Las versiones
exactas se fijan en `Cargo.lock` y `pnpm-lock.yaml`; aquí se documentan las
series y las decisiones de diseño.

## 1. Criterios de selección

1. Rendimiento predecible y sin pausas por recolector de basura.
2. Un solo lenguaje de datos en memoria: **Arrow**.
3. Ecosistema maduro en Rust para motores analíticos y búsqueda.
4. Distribución simple: un binario de escritorio pequeño.
5. Capacidad de ejecutar el core sin la UI.

## 2. Vista por capas

| Capa | Tecnología | Rol |
| --- | --- | --- |
| Shell de escritorio | **Tauri 2** | Webview del sistema + núcleo Rust, binario pequeño |
| UI | **React 19 + TypeScript strict + Vite** | Interfaz reactiva y tipada |
| Paquete JS | **pnpm** | Instalación reproducible |
| IPC | **Arrow IPC** sobre comandos Tauri | Transferencia columnar y zero-copy |
| Fachada | **carcaj-core** (Rust) | Única API que consumen los shells |
| Casos de uso | **carcaj-application** | Orquestación de puertos |
| Dominio | **carcaj-domain** | Entidades, objetos de valor y puertos |
| Motores | **DuckDB + Polars + Tantivy + SQLite** | Consulta, transformación, búsqueda, catálogo |
| Formato | **Apache Arrow** | Moneda común entre todos los motores |

## 3. Core (Rust)

- **Rust edition 2024**, toolchain stable, MSRV documentada en `Cargo.toml`.
- **Tokio** para I/O asíncrono (red, fuentes remotas).
- **Rayon** para paralelismo CPU dentro de los adaptadores.
- El trabajo bloqueante (DuckDB, Tantivy, SQLite, Polars) corre en un pool de
  worker threads, nunca en el hilo de la UI ni dentro de un worker async.
- **thiserror** en bibliotecas; **anyhow** solo en binarios.
- **serde** en los DTOs de la frontera, nunca en el dominio profundo.
- **tracing** para observabilidad estructurada y redactada.

### 3.1 Motores

| Necesidad | Motor | Motivo |
| --- | --- | --- |
| SQL, lectura de archivos y federación | **DuckDB** | OLAP in-process, vectorizado, out-of-core, lee Parquet/CSV/JSON/Arrow sin importar, extensiones `httpfs`, `postgres_scanner`, `mysql_scanner`, `sqlite_scanner`, `iceberg`, `delta` |
| Transformaciones en memoria | **Polars** | DataFrames lazy en Rust sobre Arrow, muy rápido |
| Búsqueda full-text | **Tantivy** | Índice invertido tipo Lucene, embeddable, sin servidor |
| Catálogo y metadatos | **SQLite (rusqlite, bundled)** | Transaccional, empotrado, cero administración |
| S3 / object storage | **object_store** o extensión `httpfs` de DuckDB | Una sola vía para credenciales y rangos HTTP |
| Intercambio | **arrow-rs** / **arrow-ipc** | Columnar, zero-copy, maduro |

Regla: **DuckDB es la puerta de entrada a los datos**. Se usan drivers nativos
solo cuando una extensión de DuckDB no cubre la fuente o se necesita algo que
DuckDB no expone (por ejemplo, introspección de permisos).

### 3.2 Distribución

- `duckdb` con feature `bundled` para no depender de la librería del sistema.
- `rusqlite` con feature `bundled`.
- Arrow con las features mínimas necesarias.
- Las dependencias pesadas entran por **feature flags** para poder compilar un
  core mínimo (futuro `carcaj-core` con `default-features = false`).

### 3.3 Flavors

| Flavor | Features | Uso |
| --- | --- | --- |
| `minimal` | `--no-default-features` | Core sin motores; máxima portabilidad |
| `memory` | default (`memory`) | Tests, CLI y primera UI |
| `full` | `duckdb,tantivy,sqlite` | Producto de escritorio |
| `custom` | subconjunto | Shell específico (por ejemplo, solo lectura de archivos) |

Un feature solo añade un adaptador. Nunca cambia la semántica del dominio. Con
los motores reales, cada feature activará dependencias opcionales
(`dep:duckdb`, `dep:tantivy`, ...).

## 4. Frontera core ⇄ UI

- La UI invoca comandos Tauri. El payload tabular viaja como **Arrow IPC**,
  nunca como JSON fila a fila.
- El contrato IPC se versiona (`contract_version` en cada respuesta).
- La UI no conoce DuckDB, Tantivy ni SQLite. Solo importa `@carcaj/core-client`
  (tipos generados/manuales) y `@tauri-apps/api`.
- Para el futuro core-only se puede añadir un servidor local (Arrow Flight SQL
  o JSON-RPC) sin tocar el dominio: solo un nuevo shell.

## 5. UI

- **Tauri 2** como shell: webview nativo, binario pequeño, capabilities
  explícitas.
- **React 19** con componentes funcionales y estado local mínimo.
- **TypeScript strict** con `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes` y `verbatimModuleSyntax`.
- **Vite** para dev server y build.
- **Biome** como formatter + linter (una sola herramienta, rápida).
- **Vitest** para pruebas unitarias; **Playwright** para e2e cuando exista flujo.
- Grid de resultados: **decisión pendiente (ADR)** entre Perspective (WASM,
  alto rendimiento), AG Grid (madurez) o una vista virtualizada propia.
- **Apache Arrow JS** para leer el IPC en el frontend.

## 6. Tooling y guard rails

| Herramienta | Función |
| --- | --- |
| `rustfmt` | Formato de Rust |
| `clippy` (all + pedantic) | Lint estricto de Rust |
| `cargo-deny` | Licencias, bans, fuentes y avisos |
| `cargo-audit` | Vulnerabilidades RustSec |
| `typos` | Errores ortográficos |
| `gitleaks` (CI) | Detección de secretos |
| `lefthook` | Hooks de pre-commit, commit-msg y pre-push |
| `Biome` | Formato y lint de TS/JSON/CSS |
| GitHub Actions | CI en cada push y PR |
| Dependabot | Actualizaciones de Cargo, npm y Actions |
| `cargo-nextest` (recomendado) | Runner de tests más rápido |
| `criterion` | Benchmarks de rutas calientes |
| `insta` + `proptest` (opcional) | Snapshots e invariantes de dominio |
| `scripts/check-architecture.sh` | Regla de dependencias |
| `scripts/check-file-size.sh` | Ningún archivo "todo en uno" |
| `scripts/check-secrets.sh` | Secretos obvios antes del commit |

### 6.1 Ambiente local

| Pieza | Dónde se fija |
| --- | --- |
| Rust estable + rustfmt/clippy | `rust-toolchain.toml` |
| Node y pnpm | `apps/desktop/package.json` (`engines`, `packageManager`) |
| Herramientas opcionales (mise) | `mise.toml` |
| Variables no secretas | `.env.example` (copiar a `.env`) |
| Hooks | `lefthook.yml` + `lefthook install` |
| Límites de estilo | `rustfmt.toml`, `clippy.toml`, `biome.json`, `.editorconfig` |

Los secretos reales van al llavero del sistema operativo: nunca a `.env`, a
SQLite ni a la configuración versionada.

## 7. Estrategia de rendimiento

1. **Columnar de punta a punta.** Arrow entre motores y hacia la UI.
2. **Pushdown.** Filtros, proyecciones y límites bajan a DuckDB; nunca se
   materializa una tabla completa para mostrar 100 filas.
3. **Streaming y paginación.** El core produce lotes (`RecordBatch`), no un
   `Vec` gigante.
4. **Zero-copy.** Evitar serde/JSON en la ruta caliente; usar `Bytes`/IPC.
5. **Memo mapping.** Parquet con `mmap` cuando el sistema lo permita.
6. **Hilos separados.** La UI nunca espera; el bloqueo vive en el pool de
   trabajo del core.
7. **Medición.** Benchmarks en release con datasets reales; presupuestos en
   `SPEC.md` (NFR-001 a NFR-004).

## 8. Política de versiones

- Lockfiles **sí** se versionan (hay binarios en el repo).
- Se aceptan actualizaciones de patch/minor automáticamente vía Dependabot.
- Actualizaciones de major requieren PR y pasar CI + benchmarks cuando aplique.
- MSRV: se sube solo con un ADR y una nota en el changelog.

## 9. Alternativas descartadas (y por qué)

| Alternativa | Motivo del descarte |
| --- | --- |
| Electron | Binario y consumo de memoria desproporcionados |
| Python + Qt | Distribución difícil, GIL, arranque lento |
| ClickHouse / Elasticsearch embebidos | Pensados como servidores; demasiado peso operativo |
| SQLite como motor analítico | Excelente catálogo, mal OLAP sobre millones de filas |
| DataFusion puro | Habría que construir lector de archivos, SQL y federación: más tiempo que usar DuckDB |
| Polars como único motor | SQL y federación de fuentes más limitados que DuckDB |
| JSON entre core y UI | Serialización y memoria prohibitivas |

## 10. Decisiones pendientes

- [ ] Grid de resultados (Perspective vs AG Grid vs propio) → ADR.
- [ ] Empaquetado de binarios y actualizaciones (Tauri updater vs distro).
- [ ] Llavero multiplataforma (`keyring` crate vs APIs nativas).
- [ ] Transporte del futuro core-only (Arrow Flight SQL vs JSON-RPC).
- [ ] Licencia del proyecto.
