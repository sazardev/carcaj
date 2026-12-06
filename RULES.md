# RULES · Reglas de ingeniería de Carcaj

Estas reglas son obligatorias para todo cambio. Si algo no encaja, se cambia la
regla con un ADR y un PR, nunca se ignora en silencio.

## 1. Regla de oro: dependencias

```text
UI (Tauri/React)  ──►  carcaj-core  ──►  carcaj-application  ──►  carcaj-domain
                            │                    ▲
                            └──► carcaj-adapters ┘
```

- Las dependencias **solo apuntan hacia dentro** (Regla de Dependencia de Clean
  Architecture).
- `carcaj-domain` no depende de nada del proyecto. Solo std y crates neutrales
  (`thiserror`, `uuid`).
- `carcaj-application` depende de `carcaj-domain`, nunca de adaptadores.
- `carcaj-adapters` implementa puertos del dominio/aplicación.
- `carcaj-core` es el composition root: es el único que conoce adaptadores
  concretos.
- La UI y la CLI solo dependen de `carcaj-core`. **Nunca** de adaptadores.
- Prohibido importar Tauri, React o cualquier crate de UI dentro del core.

## 2. SOLID aplicado

- **S (una responsabilidad):** una entidad, un caso de uso, un adaptador. Si un
  struct tiene "y", probablemente son dos.
- **O (abierto/cerrado):** se extiende con un adaptador nuevo detrás de un
  puerto, no con un `match` que crece en el dominio.
- **L (sustitución):** todo adaptador debe cumplir el contrato del puerto y sus
  pruebas de contrato. Nada de `unimplemented!()` en producción.
- **I (segregación):** puertos pequeños y específicos. Preferir varios traits a
  uno gordo.
- **D (inversión):** el dominio define el trait; la infraestructura lo
  implementa. Nunca al revés.

## 3. Arquitectura limpia

- Los tipos del dominio no conocen SQL, HTTP, Tauri, serde de wire, ni rutas de
  archivos específicas de una tecnología.
- Los errores técnicos se mapean a errores de dominio en el adaptador.
- La composición se hace en `carcaj-core` (constructor injection), no con
  singletons ni `static mut`.
- Arrow es la moneda común de datos en la frontera; no es una dependencia del
  dominio profundo (ver ADR-0003).
- Cada decisión estructural importante se registra en `docs/adr/`.
- **Un archivo = una responsabilidad.** Ningún archivo puede ser el lugar donde
  vive todo. Límites duros verificados por `scripts/check-file-size.sh`:
  código **400 líneas**, documentación **600 líneas**, cualquier archivo
  versionado **512 KiB**. Se divide por caso de uso, puerto, adaptador o
  componente; nunca se crea un `utils.rs`/`types.ts` cajón de sastre.
- La regla de dependencias se verifica con `scripts/check-architecture.sh`
  (imports y manifiestos), no solo con buena voluntad.

## 4. Rust

- `cargo fmt` obligatorio.
- `cargo clippy --workspace --all-targets --all-features -- -D warnings` sin warnings.
- `unsafe` **prohibido** en el workspace (el Tauri shell queda fuera y, si lo
  necesita, se justifica en un ADR).
- Prohibidos `unwrap`, `expect` y `panic!` fuera de tests. Se usan errores
  tipados.
- Errores con `thiserror` en bibliotecas; `anyhow` solo en binarios y en `main`.
- Visibilidad privada por defecto; `pub` solo cuando cruza una frontera real.
- Documentación `///` obligatoria en toda API pública. `# Errors` cuando
  devuelve `Result`.
- Newtypes para identificadores (`SourceId`, no `Uuid` suelto).
- Sin `println!` en bibliotecas: usar `tracing`.
- Sin estado global mutable. Dependencias explícitas.
- Sin `clone()` preventivo: primero medir y justificar.
- `#[must_use]` en constructores y getters puros.
- Los `cfg(test)` viven junto al código; los tests de integración en `tests/`.

## 5. Concurrencia

- El hilo de la UI nunca bloquea: comandos Tauri `async` + `spawn_blocking`.
- Trabajo bloqueante (DuckDB, SQLite, Tantivy, Polars) en el pool de worker.
- Nada de locks a través de un `await`.
- Preferir canales/ownership a `Arc<Mutex<T>>`; si hace falta, documentar por qué.
- Los adaptadores deben ser `Send + Sync` cuando se compartan entre hilos.

## 6. TypeScript / React

- `strict: true` y sin `any` explícito. Si es inevitable, `unknown` + narrowing.
- Sin lógica de negocio en componentes: la UI presenta y delega en el core.
- Sin acceso directo a datos desde la UI: solo comandos/IPC tipados.
- Componentes pequeños, props inmutables y explícitas.
- Estado local mínimo; no hay store global hasta que haya un caso de uso real.
- Accesibilidad: elementos semánticos, `aria-*` cuando aplique, foco visible,
  navegación por teclado.
- Textos de usuario centralizados para poder internacionalizar (es/en).
- `pnpm check` (Biome + `tsc` + Vitest) obligatorio.

## 7. Pruebas

- Pirámide: muchas unitarias de dominio, contract tests por adaptador, pocas e2e.
- Toda regla de negocio no trivial lleva test.
- Los adaptadores implementan una suite de contrato compartida del puerto.
- Sin red en tests unitarios. Sin dependencias de tiempo real: relojes inyectados.
- Los bugs se arreglan con un test que falla primero.
- Benchmarks (`criterion`) para rutas calientes antes de optimizar.

## 8. Rendimiento

- Nada de cargar un dataset completo para pintar una página.
- Medir en release, con datos reales, antes y después.
- Presupuestos en `SPEC.md`; si un cambio los rompe, el PR se bloquea o se
  actualiza el presupuesto con justificación.
- JSON fila a fila en la ruta caliente está prohibido: Arrow IPC.

## 9. Seguridad

- Nunca commitear secretos, tokens, `.env` reales ni credenciales.
- Credenciales en el llavero del sistema; en SQLite solo referencias.
- Logs redactados: nunca filas de datos ni secretos.
- SQL siempre parametrizado cuando haya valores del usuario.
- Permisos Tauri mínimos y CSP definida antes del primer release. La CSP base
  ya está configurada; las capabilities se revisan en cada release.
- Dependencias nuevas: justificar, revisar licencia y auditar.
- `cargo audit` y `pnpm audit` corren en CI; nunca se ignoran sin un ADR.
- Reportar vulnerabilidades de forma privada (ver `SECURITY.md`).

## 10. Git y revisión

- **Conventional Commits**: `feat:`, `fix:`, `docs:`, `refactor:`, `perf:`,
  `test:`, `build:`, `ci:`, `chore:`, `revert:`.
- Commits pequeños y con intención; no se mezcla refactor con feature.
- Ramas: `main` protegida; trabajo en `feat/...`, `fix/...`, `docs/...`.
- PR pequeño (idealmente < 400 líneas de diff), con contexto, decisión y prueba.
- Todo PR pasa CI: fmt, clippy, tests, deny, audit y frontend.
- No se hace push directo a `main` ni se fuerza el push a ramas compartidas.
- Lockfiles se versionan; nunca se ignoran en un repo con binarios.

## 11. Definición de terminado (DoD)

Un cambio está terminado cuando:

- [ ] Compila sin warnings y pasa `cargo clippy --all-features` con `-D warnings`.
- [ ] Pasa `cargo test --workspace`.
- [ ] Tiene tests nuevos o la razón explícita de por qué no.
- [ ] La documentación pública está actualizada (`///`, `SPEC`, `STACK`, ADR).
- [ ] No rompe presupuestos de rendimiento o los justifica.
- [ ] No añade secretos ni dependencias sin revisar.
- [ ] El PR describe el qué, el por qué y cómo se verificó.
- [ ] `lefthook run pre-commit` y `lefthook run pre-push` pasan localmente.

## 12. Revisión de código: checklist

- ¿Respeta la regla de dependencias?
- ¿El puerto está en la capa correcta y es pequeño?
- ¿El adaptador mapea errores y no filtra detalles?
- ¿Hay unwrap/panic/unsafe escondido?
- ¿La UI está libre de lógica de negocio?
- ¿Hay test del comportamiento nuevo?
- ¿La ruta caliente evita copias y JSON?
- ¿Se actualizó la documentación o el ADR?

## 13. Fitness functions

La arquitectura se verifica automáticamente, no se confía en la disciplina:

| Script | Qué garantiza | Dónde corre |
| --- | --- | --- |
| `scripts/check-architecture.sh` | Regla de dependencias en imports y manifiestos | pre-commit + CI |
| `scripts/check-file-size.sh` | Ningún archivo "todo en uno" ni gigante | pre-commit + CI |
| `scripts/check-secrets.sh` | Sin secretos obvios en lo que se commitea | pre-commit |
| `scripts/check-commit-msg.sh` | Conventional Commits | commit-msg |
| `cargo deny` / `cargo audit` / `pnpm audit` | Supply chain | pre-push + CI |
| `cargo clippy -D warnings` | Correctitud y estilo Rust | pre-commit + CI |

Si una regla importante no tiene una fitness function, es una aspiración, no una
regla. Añadir el script cuando se pueda automatizar.

## 14. Flavors y features

- El core se compila por **flavors** (features de Cargo): `minimal`
  (`--no-default-features`), `memory` (default: tests y CLI), `full`
  (`duckdb + tantivy + sqlite`) y `custom` (cualquier subconjunto).
- **Todo feature suma un adaptador; nunca cambia la semántica del dominio.**
- `cargo check -p carcaj-core --no-default-features` debe compilar siempre.
- Un feature nuevo debe: documentarse en `STACK.md`, añadirse al `full` si
  corresponde, y pasar `cargo check` con y sin default features.
- Las dependencias pesadas son opcionales y se activan con el feature del
  adaptador (`dep:duckdb`, `dep:tantivy`, ...).
- Los shells eligen su flavor; el dominio no sabe de flavors.
