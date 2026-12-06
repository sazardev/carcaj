# Carcaj

<p align="center">
  <img src="assets/carcaj-mark.svg" width="72" height="72" alt="Carcaj" />
</p>

> Muchas fuentes. Una interfaz. Velocidad de flecha.

**Carcaj** es una aplicación de escritorio para explorar, consultar y buscar datos
dispersos en archivos locales, almacenamiento S3, bases relacionales y lakehouses
(Iceberg/Delta) sin moverlos de su origen.

**Estado:** fundación con primer corte vertical (`v0.1.0`): catálogo SQLite,
consultas DuckDB, salida Arrow IPC, CLI headless y UI de escritorio para
gestionar fuentes, buscar y consultar.

## Por qué

- Los datos viven en demasiados sitios y formatos.
- Las herramientas existentes o son clientes SQL sin analítica, o son monstruos
  de servidor que mueven los datos a otro lado.
- La latencia mata la exploración: si una consulta tarda, dejas de preguntar.
- Los datos sensibles no deberían salir de tu máquina para poder analizarlos.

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
│  carcaj-adapters · DuckDB, Tantivy,      │
│                    SQLite, S3, ...        │
└─────────────────────┬────────────────────┘
                      │
   archivos locales · S3 · Postgres · MySQL · SQLite · Iceberg · Delta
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
│   ├── carcaj-adapters/       # Implementaciones (DuckDB, Tantivy, SQLite...)
│   └── carcaj-core/           # Fachada + composition root
├── apps/
│   ├── carcaj-cli/            # Shell headless (prueba de que el core es independiente)
│   └── desktop/               # Tauri + React (UI)
├── docs/adr/                  # Decisiones de arquitectura
├── scripts/                   # Guard rails ejecutables
├── SPEC.md                    # Qué construimos y para quién
├── STACK.md                   # Con qué lo construimos y por qué
├── RULES.md                   # Reglas de ingeniería del proyecto
└── ARCHITECTURE.md            # Cómo está estructurado el sistema
```

## Requisitos

- **Rust** stable (edición 2024).
- **Node.js** >= 22 y **pnpm**.
- **lefthook** para los hooks de git.
- **mise** (opcional) para instalar las herramientas de `mise.toml`.
- Dependencias de sistema de Tauri. En Linux/Arch:
  `base-devel curl wget file openssl webkit2gtk-4.1 librsvg`.
- Opcional pero recomendado: `cargo-deny`, `cargo-audit`, `typos`, `gitleaks`.

## Arranque

```bash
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
| `cargo run -p carcaj-cli -- query --format ipc "..." > out.arrow` | Salida Arrow IPC |
| `cargo deny check` | Licencias, bans, avisos de seguridad |
| `cargo audit` | Vulnerabilidades conocidas (RustSec) |
| `pnpm --dir apps/desktop check` | Biome + TypeScript + Vitest |
| `pnpm --dir apps/desktop audit --audit-level high` | Vulnerabilidades npm |
| `pnpm --dir apps/desktop audit --audit-level high` | Vulnerabilidades npm |
| `./scripts/check-architecture.sh` | Regla de dependencias |
| `./scripts/check-file-size.sh --all` | Límites de tamaño por archivo |
| `pnpm --dir apps/desktop tauri dev` | App de escritorio en modo desarrollo |
| `lefthook run pre-commit` | Ejecuta el guard rail de commit a mano |

## Documentación

- [SPEC.md](SPEC.md): problema, usuarios, alcance y requisitos.
- [STACK.md](STACK.md): stack técnico y decisiones de rendimiento.
- [RULES.md](RULES.md): reglas que todo cambio debe cumplir.
- [ARCHITECTURE.md](ARCHITECTURE.md): Clean Architecture, grafos de dependencias y flujo de datos.
- [CHANGELOG.md](CHANGELOG.md): cambios notables.
- [docs/adr](docs/adr): decisiones registradas (ADRs).

## Licencia

Por definir. Hasta que se añada una licencia, todos los derechos quedan
reservados.
