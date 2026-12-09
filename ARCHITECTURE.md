# ARCHITECTURE · Carcaj

## 1. Objetivo

Un **core** de datos rápido, sin dependencias de UI, y una **UI** de escritorio
delgada que lo consume por una frontera estrecha y versionada. El core debe poder
ejecutarse solo (CLI, daemon, servidor, pruebas) sin arrastrar Tauri ni React.

## 2. Capas

```text
┌─────────────────────────────────────────────────────────────┐
│ Shells (adaptadores de entrada)                              │
│   apps/desktop/src-tauri   apps/carcaj-cli (CLI + MCP)       │
└───────────────────────────┬─────────────────────────────────┘
                            │ carcaj-core (fachada pública)
┌───────────────────────────▼─────────────────────────────────┐
│ carcaj-core · composition root                              │
│   construye el grafo de objetos y expone casos de uso        │
├─────────────────────────────────────────────────────────────┤
│ carcaj-application · casos de uso                           │
│   orquesta puertos; no conoce implementaciones               │
├─────────────────────────────────────────────────────────────┤
│ carcaj-domain · entidades, objetos de valor y puertos        │
│   reglas de negocio puras                                   │
└───────────────────────────▲─────────────────────────────────┘
                            │ implementa puertos
┌───────────────────────────┴─────────────────────────────────┐
│ carcaj-adapters · infraestructura                           │
│   DuckDB · Tantivy · SQLite · S3 · PostgreSQL · Iceberg...   │
└─────────────────────────────────────────────────────────────┘
```

## 3. Grafo de crates

```text
carcaj-domain          (sin dependencias del proyecto)

carcaj-application ──► carcaj-domain

carcaj-adapters ─────► carcaj-domain
        │
        └────────────► carcaj-application
        (implementa puertos)

carcaj-core ─────────► carcaj-domain
        │              carcaj-application
        └────────────► carcaj-adapters   (solo para componer)

carcaj-cli ──────────► carcaj-core
carcaj-desktop ──────► carcaj-core       (src-tauri, workspace aparte)
```

### Matriz de dependencias

| Crate | Puede depender de | Prohibido |
| --- | --- | --- |
| `carcaj-domain` | std, `thiserror`, `uuid` | application, adapters, core, UI, DuckDB, Tauri |
| `carcaj-application` | domain | adapters, core, UI, motores concretos |
| `carcaj-adapters` | domain, application | core, UI |
| `carcaj-core` | domain, application, adapters | UI, Tauri |
| `carcaj-cli` | core | adapters directamente |
| `src-tauri` | core | adapters directamente |

La UI **nunca** importa `carcaj-adapters`, aunque esté en el mismo workspace.

### Frontera IPC

La UI solo habla con `src-tauri` por comandos Tauri: DTOs serializados y bytes
Arrow IPC. Esa frontera no está generada, así que se vigila con
`scripts/check-ipc-contract.py`, que compara campo a campo los DTOs de Rust con
los tipos de `apps/desktop/src/lib/core.ts` (respetando `rename_all =
"camelCase"`) y las claves de metadatos del Arrow IPC declaradas en
`carcaj-application` y `lib/arrow.ts`. Se ejecuta en el hook de pre-commit. Siguiente paso cuando haya
build de Tauri: generar los tipos con `ts-rs` en lugar de mantenerlos a mano.

## 4. Puertos y adaptadores

| Puerto | Capa | Adaptadores previstos |
| --- | --- | --- |
| `SourceRepository` | domain | SQLite (`SqliteSourceRepository`), memoria |
| `SearchIndex` | domain | memoria; Tantivy pendiente |
| `QueryExecutor` | application | `DuckDB` (`DuckDbQueryExecutor`); `UnavailableQueryExecutor` falla explícitamente en flavor `memory` |
| `VolumeProvider` | domain | `sysinfo` (`SysinfoVolumeProvider`, feature `media`), fakes en tests |
| `LanguageModel` | application | Ollama (`OllamaLanguageModel`, feature `ai`); fakes en tests |
| `SecretStore` (futuro) | application | Llavero del SO |
| `SourceConnector` (futuro) | application | Archivos, S3, Postgres, MySQL, Iceberg, Delta |

La federación de fuentes vive en el adaptador DuckDB: `federation` expone cada
fuente local como vista SQL y `federation_sqlite` copia las tablas de una base
SQLite a un esquema con el nombre de la fuente.

Regla: un puerto describe **lo que el caso de uso necesita**, no lo que un
motor concreto ofrece.

## 5. Flujo de una consulta (objetivo v1)

```text
React (editor SQL)
  │ invoke("query", { sql, page })
  ▼
Tauri command (src-tauri)
  │ DTO validado
  ▼
carcaj-core::Carcaj::query().execute(&query)
  │
  ▼
carcaj-application::RunQuery
  │  QueryExecutor::execute(Query)   ◄── puerto
  ▼
carcaj-adapters::query_duckdb
  │  SQL + pushdown + streaming
  ▼
DuckDB  ──►  RecordBatch (Arrow)
  │
  ▼
IPC Arrow (bytes)  ──►  React grid
```

Nada de este flujo serializa filas a JSON.

Primer corte implementado (sin UI todavía): el CLI abre el catálogo SQLite,
registra fuentes y ejecuta SQL en `DuckDB`; `QueryResult` conserva el esquema y
los `RecordBatch`, y `to_ipc` produce el stream Arrow que consumirá la UI.

## 6. Modelo de errores

```text
Adaptador (error técnico)
   │ mapea
   ▼
DomainError (tipado, thiserror)
   │ propaga por la fachada
   ▼
Shell (CLI / Tauri): DTO serializable, sin detalles internos
   │
   ▼
UI: mensaje accionable + código de correlación
```

- Los detalles técnicos se registran con `tracing`, no se muestran.
- La fachada expone `DomainError`; cada shell lo traduce a su DTO.
- Nunca se devuelve un stack trace a la UI.
- Los errores de usuario (SQL inválido, credenciales) son distintos de los
  errores internos.

## 7. Concurrencia

- Tokio para red y fuentes remotas.
- Pool bloqueante separado para DuckDB/SQLite/Tantivy/Polars.
- La UI recibe lotes por streaming y los pinta de forma incremental.
- Sin locks a través de `await`; ownership y canales primero.

## 8. Core-only: cómo se separa

`carcaj-core` + sus dependencias no incluyen Tauri, React ni Node. Hoy se
demuestra con `apps/carcaj-cli`:

- `carcaj-cli` con más comandos.
- `carcaj mcp`: servidor MCP por stdio para agentes (el core expuesto como
  herramientas).
- `carcajd` (daemon local) exponiendo el core por IPC, en el futuro.

El `src-tauri` está **excluido del workspace** de Cargo a propósito: la UI no
puede contaminar el grafo del core.

## 9. Frontera Arrow

Arrow es el formato canónico de datos en memoria y en tránsito. Se considera un
**tipo de valor técnico compartido**, no un detalle de infraestructura. Aun así:

- el dominio no depende de Arrow en la fundación;
- los DTOs de la frontera usan Arrow IPC;
- la UI nunca recibe objetos del motor, solo bytes Arrow + un esquema.

Ver ADR-0003.

## 10. Decisiones registradas

| ADR | Tema |
| --- | --- |
| [0001](docs/adr/0001-record-architecture-decisions.md) | Registrar decisiones con ADRs |
| [0002](docs/adr/0002-clean-architecture-and-core-ui-split.md) | Clean Architecture y separación core/UI |
| [0003](docs/adr/0003-arrow-as-the-data-boundary.md) | Arrow IPC como frontera de datos |
| [0004](docs/adr/0004-msrv-1-89-for-sqlite-patch.md) | MSRV 1.89 para parchear SQLite |

## 11. Flavors de compilación

El core se compila por features de Cargo. Un flavor solo **añade adaptadores**;
nunca cambia las reglas del dominio.

| Flavor | Comando | Contenido |
| --- | --- | --- |
| `minimal` | `cargo check -p carcaj-core --no-default-features` | Dominio, aplicación y fachada sin motores |
| `memory` | default | Adaptadores en memoria (tests, CLI, primera UI) |
| `full` | `--features full` | `DuckDB` + SQLite (+ Tantivy pendiente) |
| `custom` | cualquier subconjunto | Combinación explícita para un shell |

```text
carcaj-core features
├── memory   → carcaj-adapters/memory
├── duckdb   → carcaj-adapters/duckdb
├── tantivy  → carcaj-adapters/tantivy
├── sqlite   → carcaj-adapters/sqlite
├── media    → carcaj-adapters/media   (volúmenes)
├── ai       → carcaj-adapters/ai      (Ollama)
└── full     = duckdb + tantivy + sqlite
```

Reglas: todo feature es aditivo, `--no-default-features` siempre compila y las
dependencias pesadas son opcionales (`dep:duckdb`, ...). Cuando lleguen los
motores reales se añadirá una matriz de features (`cargo hack`) a CI.

## 12. Fitness functions

La arquitectura se comprueba, no se supone:

| Comprobación | Script | Dónde |
| --- | --- | --- |
| Regla de dependencias (imports + manifiestos) | `scripts/check-architecture.sh` | pre-commit, CI |
| Tamaño máximo por archivo | `scripts/check-file-size.sh` | pre-commit, CI |
| Secretos obvios en staged | `scripts/check-secrets.sh` | pre-commit |
| Supply chain | `cargo deny`, `cargo audit`, `pnpm audit` | pre-push, CI |
| Lint estricto | `cargo clippy`, Biome | pre-commit, CI |
| Flavors | `cargo check --no-default-features` | pre-push, CI |
