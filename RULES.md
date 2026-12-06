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

## 4. Rust

- `cargo fmt` obligatorio.
- `cargo clippy --workspace --all-targets -- -D warnings` sin warnings.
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
- Permisos Tauri mínimos y CSP definida antes del primer release.
- Dependencias nuevas: justificar, revisar licencia y auditar.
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

- [ ] Compila sin warnings y pasa `cargo clippy` con `-D warnings`.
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
