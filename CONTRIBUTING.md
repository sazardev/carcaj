# Contribuir a Carcaj

Gracias por tu interés. Carcaj es un proyecto pequeño y las contribuciones son
bienvenidas: código, documentación, traducciones (es/en), diseño de
integraciones, tests o reportes de bugs.

## Antes de empezar

- Lee [README.md](README.md), [RULES.md](RULES.md) y
  [ARCHITECTURE.md](ARCHITECTURE.md).
- Para cambios grandes, abre un issue antes de escribir código.
- Las decisiones de arquitectura se registran con un ADR en `docs/adr/`.
- El roadmap de integraciones vive en [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Requisitos

- Rust stable (lo fija `rust-toolchain.toml`).
- Node.js >= 22 y pnpm.
- lefthook para los hooks de git.
- Dependencias de sistema de Tauri. En Linux/Arch:
  `base-devel curl wget file openssl webkit2gtk-4.1 librsvg`.

## Poner en marcha

```bash
git clone https://github.com/sazardev/carcaj.git
cd carcaj
lefthook install
pnpm --dir apps/desktop install
cargo run -p carcaj-cli -- doctor
pnpm --dir apps/desktop tauri dev
```

## Comprobaciones

Antes de abrir un PR, ejecuta lo mismo que CI:

```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets --all-features -- -D warnings
cargo test --workspace --all-features
cargo deny check
cargo audit
pnpm --dir apps/desktop check
./scripts/check-architecture.sh
./scripts/check-file-size.sh --all
./scripts/check-secrets.sh
```

Los hooks de lefthook ejecutan casi todo esto en `pre-commit` y `pre-push`.
No uses `--no-verify`.

## Estilo

- **Rust:** `cargo fmt`, sin `unsafe`, sin `unwrap`/`expect`/`panic!` fuera de
  tests, errores tipados con `thiserror`, documentación `///` en APIs públicas.
- **Frontend:** Biome, TypeScript estricto, sin `any`, componentes pequeños.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat:`, `fix:`, `docs:`, `refactor:`, `perf:`, `test:`, `build:`, `ci:`,
  `chore:`, `revert:`).
- **Un archivo = una responsabilidad.** El límite es 400 líneas de código.

## Arquitectura

La regla de dependencias apunta hacia dentro:

```text
UI (Tauri/React) ──► carcaj-core ──► carcaj-application ──► carcaj-domain
                         │                    ▲
                         └──► carcaj-adapters ┘
```

- La UI solo habla con `carcaj-core`.
- El dominio no conoce motores, SO, SQL ni credenciales.
- Un adaptador nuevo se añade detrás de un puerto, con su feature de Cargo y
  sus contract tests.

## Pull requests

- Rama `feat/...`, `fix/...`, `docs/...` o `chore/...`.
- PR pequeño, con qué cambia, por qué y cómo se probó.
- Actualiza la documentación o el ADR si cambia una decisión.
- Añade tests: si arreglas un bug, primero el test que falla.
- Los PRs pasan por revisión y CI antes de mergear a `main`.

## Tests

- Unitarios de dominio sin red ni relojes reales.
- Contract tests por cada puerto/adaptador.
- Integración con recursos externos solo si está *gated* por variables de
  entorno (`CARCAJ_*`) y se salta limpiamente si faltan.
- Benchmarks con `criterion` antes de optimizar rutas calientes.

## Dónde empezar

- Issues etiquetados como `good first issue` o `help wanted`.
- Documentación, typos, tests y adaptadores pendientes
  (`crates/carcaj-adapters/src/*`).
- Roadmap de integraciones: [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Conducta

Al participar aceptas el [código de conducta](CODE_OF_CONDUCT.md).

## Dudas

Abre un issue con la etiqueta `question`.
