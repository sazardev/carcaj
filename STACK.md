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
| Motores | **DuckDB + SQLite** (integrados); **Polars + Tantivy** (planificados) | Consulta, transformación, búsqueda, catálogo |
| IA local | **Ollama** por HTTP (`reqwest`) | Preguntas y generación de SQL sin nube |
| Agentes | **MCP** por stdio (`serde_json`) | Otro shell que controla el core |
| Formato | **Apache Arrow** | Moneda común entre todos los motores |

## 3. Core (Rust)

- **Rust edition 2024**, toolchain stable, MSRV documentada en `Cargo.toml`.
- **Tokio** para I/O asíncrono (red, fuentes remotas).
- **Rayon** para paralelismo CPU dentro de los adaptadores.
- El trabajo bloqueante (DuckDB, Tantivy, SQLite, Polars) corre en un pool de
  worker threads, nunca en el hilo de la UI ni dentro de un worker async.
- **thiserror** en bibliotecas; **anyhow** solo en binarios.
- **serde** en los DTOs de la frontera, nunca en el dominio profundo.
- **serde_json** para el protocolo MCP y la respuesta de Ollama.
- **reqwest** (bloqueante, sin TLS: el endpoint es localhost) solo en el
  adaptador de IA.
- **tracing** para observabilidad estructurada y redactada.

> Estado: `DuckDB` y SQLite ya están integrados. Tokio, Rayon, Polars y Tantivy
> forman parte del stack objetivo y todavía no son dependencias.

### 3.1 Motores

| Necesidad | Motor | Motivo |
| --- | --- | --- |
| SQL, lectura de archivos y federación | **DuckDB** | OLAP in-process, vectorizado, out-of-core, lee Parquet/CSV/JSON/Arrow sin importar, extensiones `httpfs`, `postgres_scanner`, `mysql_scanner`, `sqlite_scanner`, `iceberg`, `delta` |
| Transformaciones en memoria | **Polars** | DataFrames lazy en Rust sobre Arrow, muy rápido |
| Búsqueda full-text | **Tantivy** | Índice invertido tipo Lucene, embeddable, sin servidor |
| Catálogo y metadatos | **SQLite (rusqlite, bundled)** | Transaccional, empotrado, cero administración |
| S3 / object storage | **object_store** o extensión `httpfs` de DuckDB | Una sola vía para credenciales y rangos HTTP |
| Intercambio | **arrow-rs** / **arrow-ipc** | Columnar, zero-copy, maduro |
| IA local | **Ollama** (`/api/generate`) | Modelos locales, sin enviar datos fuera |
| Agentes | **MCP** (JSON-RPC stdio) | Control del core por herramientas |

Regla: **DuckDB es la puerta de entrada a los datos**. Se usan drivers nativos
solo cuando una extensión de DuckDB no cubre la fuente o se necesita algo que
DuckDB no expone (por ejemplo, introspección de permisos).

Series del primer corte: `duckdb` 1.4.5 exacto (sus minor rompen API; se sube en
un PR con cambios de código), `rusqlite` 0.43.x (bundled) y `arrow` 56.x. Las
versiones exactas viven en `Cargo.lock`.

Limitaciones conocidas del primer corte:

- `duckdb-rs` convierte un error de fetch a mitad de stream en fin de stream; no
  se puede distinguir un resultado parcial de uno completo.
- El índice Tantivy está pendiente (la búsqueda usa el índice en memoria).
- La guarda de solo lectura es contra escrituras accidentales, no un sandbox:
  el SQL del usuario es privilegiado y puede leer archivos y red como el
  proceso.
- `arrow-data` 56.x arrastra el aviso de unsoundness `RUSTSEC-2026-0442`
  (RunEndEncoded). No usamos ese tipo; Arrow 56 está fijado por `duckdb` 1.4 y
  se revisará al subir de versión.

### 3.2 Distribución

- `duckdb` con feature `bundled` para no depender de la librería del sistema.
- `rusqlite` con feature `bundled`.
- Arrow con las features mínimas necesarias.
- Las dependencias pesadas entran por **feature flags**: `carcaj-core` ya
  compila con `default-features = false` (flavor `minimal`).
- El updater usa `tauri-plugin-updater` con firmas minisign y el `latest.json`
  de GitHub Releases; la clave pública vive en `tauri.conf.json` y la privada
  fuera del repo (ver `RELEASING.md`).

### 3.3 Flavors

| Flavor | Features | Uso |
| --- | --- | --- |
| `minimal` | `--no-default-features` | Core sin motores; máxima portabilidad |
| `memory` | default (`memory`) | Tests y UI de escritorio (el CLI añade más) |
| `full` | `duckdb,tantivy,sqlite` | Producto de escritorio (el shell aún no lo activa) |
| `custom` | subconjunto | Shell específico; el CLI usa `sqlite,duckdb,memory` |

Un feature solo añade un adaptador. Nunca cambia la semántica del dominio. Cada
feature activa dependencias opcionales (`dep:duckdb`, `dep:rusqlite`, ...).
`media` es ortogonal a los flavors: añade detección de volúmenes (discos
externos, USB y shares montados) con `sysinfo`, sin tocar el motor. `ai` es
también ortogonal: añade el adaptador de Ollama para la IA local.

## 4. Frontera core ⇄ UI

- La UI invoca comandos Tauri. El payload tabular viaja como **Arrow IPC**,
  nunca como JSON fila a fila.
- El contrato IPC se versiona en el metadata del schema Arrow
  (`carcaj.contract_version`, `carcaj.row_count`, `carcaj.truncated`).
- La UI no conoce DuckDB, Tantivy ni SQLite. Solo importa `./lib/core` (tipos
  locales) y `@tauri-apps/api`.
- Para el futuro core-only se puede añadir un servidor local (Arrow Flight SQL
  o JSON-RPC) sin tocar el dominio: solo un nuevo shell. Ya existe uno: `carcaj
  mcp` sirve el core por MCP (JSON-RPC sobre stdio) para agentes.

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
- **Apache Arrow JS** (`apache-arrow`) para leer el IPC en el frontend.
- **ECharts 6 + echarts-gl** para los 16 tipos de gráfico 2D/3D (GL se carga
  bajo demanda).
- **hyparquet-writer** para exportar Parquet desde el navegador.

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
