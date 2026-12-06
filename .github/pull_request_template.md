## Qué cambia

<!-- Una o dos frases. -->

## Por qué

<!-- Problema, contexto o decisión. Enlaza el issue o el ADR. -->

## Cómo se verificó

- [ ] `cargo test --workspace`
- [ ] `cargo clippy --workspace --all-targets -- -D warnings`
- [ ] `pnpm --dir apps/desktop check` (si toca la UI)
- [ ] Prueba manual:

## Checklist

- [ ] Respeta la regla de dependencias (`RULES.md`).
- [ ] No añade secretos ni dependencias sin justificar.
- [ ] Actualiza documentación o ADR si cambia una decisión.
- [ ] No rompe los presupuestos de rendimiento (o lo justifica).
