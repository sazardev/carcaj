# Carcaj

<p align="center">
  <img src="assets/carcaj-mark.svg" width="72" height="72" alt="Carcaj" />
</p>

<p align="center">
  <a href="https://github.com/sazardev/carcaj/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/sazardev/carcaj/actions/workflows/ci.yml/badge.svg" /></a>
  <a href="LICENSE-MIT"><img alt="Licencia" src="https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg" /></a>
  <img alt="Rust 1.89+" src="https://img.shields.io/badge/rust-1.89%2B-orange.svg" />
  <img alt="PRs welcome" src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg" />
</p>

> Muchas fuentes. Una interfaz. Velocidad de flecha.

**Carcaj** es una aplicación de escritorio para explorar, consultar y buscar
datos dispersos en archivos locales, discos externos, almacenamiento S3, bases
relacionales y lakehouses (Iceberg/Delta) sin moverlos de su origen.

![Workspace de Carcaj con datos de ejemplo](docs/assets/workspace.png)

**Estado:** fundación con primer corte vertical (`v0.1.0`). El core Rust, la
CLI y la UI de escritorio funcionan; las integraciones de datos remotas están
en diseño ([docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)). Todavía no hay
binarios publicados: compila desde el código.

## Por qué

- Los datos viven en demasiados sitios y formatos.
- Las herramientas existentes o son clientes SQL sin analítica, o son monstruos
  de servidor que mueven los datos a otro lado.
- La latencia mata la exploración: si una consulta tarda, dejas de preguntar.
- Los datos sensibles no deberían salir de tu máquina para poder analizarlos.

## Qué incluye hoy

- **Core Rust** con Clean Architecture: dominio, aplicación, adaptadores y
  fachada (`carcaj-core`) sin dependencias de UI.
- **Federación local**: cada fuente registrada se expone como vista SQL con su
  nombre (`SELECT * FROM ventas`) y se puede unir con las demás. Las bases
  SQLite exponen sus tablas como `fuente.tabla`.
- **Catálogo SQLite** persistente y **DuckDB** embebido para consultar.
- **Resultados Arrow IPC** de punta a punta.
- **CLI headless** (`carcaj doctor`, fuentes, consultas en varios formatos,
  `shell` interactivo, workspaces, volúmenes, `ask` y `mcp`).
- **Servidor MCP** (`carcaj mcp`): un agente controla el core por JSON-RPC sobre
  stdio (fuentes, esquemas, SQL y la IA local).
- **IA local opcional** (Ollama): preguntas y generación de SQL con el catálogo
  como contexto, sin enviar datos a la nube.
- **Cancelación de consultas** en ejecución desde la UI.
- **UI de escritorio** (Tauri 2 + React 19): panel de fuentes, búsqueda, editor
  SQL multi-pestaña con resaltado y autocompletado desde el esquema, tabla
  interactiva y pantalla de ajustes con rutas propias.
- **Vistas de datos**: barras, líneas, área, dona, dispersión, histograma, caja,
  heatmap, KPI, radar, sankey, treemap, sunburst, embudo, gauge, velas,
  paralelas, polar, río temático, mapa mundial y **3D** (dispersión, barras y
  superficie), con zoom sobre series largas y perfil de columna (nulos,
  distintos, mín/máx/media, top valores).
- **Grid de resultados**: selección con ratón y teclado, copia de celda/fila/
  columna/selección y exportación a TSV, CSV, JSON, JSONL, Markdown, texto, SQL,
  Arrow IPC y Parquet. Menú contextual con acciones según el contexto.
- **Historial y favoritas** de consultas en el editor SQL, persistidos localmente.
- **Workspaces `.carcaj`**: guarda y abre fuentes + consulta como archivo
  versionable en Git.
- **Temas monocromáticos**, tipografía, densidad, layout y atajos configurables.
- **Detección de volúmenes** montados (discos externos, USB y shares de red).
- **Modo seed**: la UI funciona con datos de ejemplo en el navegador, sin
  backend, para iterar en el diseño.
- **Guard rails**: clippy estricto, `cargo-deny`/`cargo-audit`, typos, límites de
  tamaño, hooks de git y CI.

![Gráficos y perfil de columna](docs/assets/chart.png)

## Arquitectura en una mirada

```text
┌──────────────────────────────────────────┐
│  UI · Tauri 2 + React 19 + TypeScript     │
└─────────────────────┬────────────────────┘
                      │  Arrow IPC (contrato versionado)
┌─────────────────────▼────────────────────┐
│  carcaj-core · fachada / composition    │
│  ┌────────────────────────────────────┐  │
│  │ carcaj-application · casos de uso │  │
│  │ carcaj-domain · entidades, puertos│  │
│  └────────────────────────────────────┘  │
│  carcaj-adapters · DuckDB, SQLite,       │
│                    sysinfo, memoria     │
└─────────────────────┬────────────────────┘
                      │
   archivos locales · volúmenes · S3 · Postgres · MySQL · SQLite · Iceberg · Delta
```

El **core no depende de la UI**. Se puede ejecutar sin ella (`carcaj-cli`, y en el
futuro un daemon o servidor embebido). La UI nunca habla con los datos: solo con
la fachada del core.

## Mapa del repositorio

```text
carcaj/
├── crates/
│   ├── carcaj-domain/         # Entidades, objetos de valor y puertos
│   ├── carcaj-application/    # Casos de uso que orquestan puertos
│   ├── carcaj-adapters/       # DuckDB, SQLite, sysinfo, memoria
│   └── carcaj-core/           # Fachada + composition root
├── apps/
│   ├── carcaj-cli/            # Shell headless
│   └── desktop/               # Tauri + React (UI)
├── docs/
│   ├── adr/                   # Decisiones de arquitectura
│   ├── assets/                # Capturas
│   └── INTEGRATIONS.md        # Roadmap técnico de integraciones
├── scripts/                   # Guard rails ejecutables
├── SPEC.md                    # Qué construimos y para quién
├── STACK.md                   # Con qué lo construimos y por qué
├── RULES.md                   # Reglas de ingeniería
├── ARCHITECTURE.md            # Cómo está estructurado el sistema
└── CONTRIBUTING.md            # Cómo contribuir
```

## Requisitos

- **Rust** stable (edición 2024).
- **Node.js** >= 22 y **pnpm**.
- **lefthook** para los hooks de git.
- **mise** (opcional) para instalar las herramientas de `mise.toml`.
- Dependencias de sistema de Tauri. En Linux/Arch:
  `base-devel curl wget file openssl webkit2gtk-4.1 librsvg`.

## Arranque

```bash
git clone https://github.com/sazardev/carcaj.git
cd carcaj
mise install                    # opcional: herramientas de desarrollo
cp .env.example .env            # opcional: configuración local no secreta
lefthook install
pnpm --dir apps/desktop install

# Core headless
cargo run -p carcaj-cli -- doctor

# Catálogo y consultas (por defecto en XDG_DATA_HOME/carcaj/carcaj.db)
cargo run -p carcaj-cli -- sources add --name ventas --kind local-file --location /data/ventas.parquet
cargo run -p carcaj-cli -- sources list
cargo run -p carcaj-cli -- query "select 42 as answer"
cargo run -p carcaj-cli -- query --format ipc "select 42 as answer" > result.arrow
cargo run -p carcaj-cli -- query --format json "select 42 as answer"

# UI de escritorio
pnpm --dir apps/desktop tauri dev
```

## Comandos útiles

| Comando | Qué hace |
| --- | --- |
| `cargo test --workspace --all-features` | Pruebas del core (incluye doctests) |
| `cargo clippy --workspace --all-targets --all-features -- -D warnings` | Lint de Rust |
| `cargo fmt --all` | Formatea Rust |
| `cargo check -p carcaj-core --no-default-features` | Flavor `minimal` |
| `cargo run -p carcaj-cli -- doctor` | Estado del core y su flavor |
| `cargo run -p carcaj-cli -- query "SELECT 42"` | Consulta DuckDB con salida de tabla |
| `cargo run -p carcaj-cli -- query --format json "SELECT 42"` | Consulta con salida JSON (o `jsonl`) |
| `cargo run -p carcaj-cli -- ask "¿qué es un puerto?"` | IA local con Ollama |
| `cargo run -p carcaj-cli -- ask --sql "top ventas por región"` | Genera SQL con el catálogo como contexto |
| `cargo run -p carcaj-cli -- mcp` | Sirve el core por MCP (stdio) para agentes |
| `cargo deny check` | Licencias, bans, avisos de seguridad |
| `cargo audit` | Vulnerabilidades conocidas (RustSec) |
| `pnpm --dir apps/desktop check` | Biome + TypeScript + Vitest |
| `pnpm --dir apps/desktop audit --audit-level high` | Vulnerabilidades npm |
| `./scripts/check-architecture.sh` | Regla de dependencias |
| `./scripts/check-file-size.sh --all` | Límites de tamaño por archivo |
| `pnpm --dir apps/desktop tauri dev` | App de escritorio en modo desarrollo |
| `lefthook run pre-commit` | Ejecuta el guard rail de commit a mano |

## Documentación

- [SPEC.md](SPEC.md): problema, usuarios, alcance y requisitos.
- [docs/USAGE.md](docs/USAGE.md): guía de uso (escritorio, CLI, MCP, IA local).
- [STACK.md](STACK.md): stack técnico y decisiones de rendimiento.
- [RULES.md](RULES.md): reglas que todo cambio debe cumplir.
- [ARCHITECTURE.md](ARCHITECTURE.md): Clean Architecture, grafos de dependencias y flujo de datos.
- [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md): roadmap técnico de integraciones.
- [CHANGELOG.md](CHANGELOG.md): cambios notables.
- [docs/adr](docs/adr): decisiones registradas (ADRs).
- [RELEASING.md](RELEASING.md): versionado, changelog, updater y release.
- [SECURITY.md](SECURITY.md): cómo reportar vulnerabilidades.

## Contribuir

Las contribuciones son bienvenidas: código, documentación, tests, traducciones
o reportes de bugs.

1. Lee [CONTRIBUTING.md](CONTRIBUTING.md) y [RULES.md](RULES.md).
2. Abre un issue antes de un cambio grande.
3. Haz un fork, una rama `feat/...` o `fix/...` y un PR pequeño con cómo lo probaste.

Los issues etiquetados como `good first issue` son un buen punto de partida.
Al participar aceptas el [código de conducta](CODE_OF_CONDUCT.md).

## Licencia

Doble licencia **MIT OR Apache-2.0**, la convención del ecosistema Rust. Puedes
usar Carcaj bajo cualquiera de las dos:

- [LICENSE-MIT](LICENSE-MIT)
- [LICENSE-APACHE](LICENSE-APACHE)

Salvo que indiques lo contrario, cualquier contribución se entiende licenciada
bajo estos mismos términos.
