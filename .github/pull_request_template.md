Antes de abrir este PR, lee [CONTRIBUTING.md](../CONTRIBUTING.md) y
[RULES.md](../RULES.md).

## Qué cambia

<!-- Una o dos frases. -->

## Por qué

<!-- Problema, contexto o decisión. Enlaza el issue o el ADR. -->

## Cómo se verificó

- [ ] `cargo test --workspace --all-features`
- [ ] `cargo clippy --workspace --all-targets --all-features -- -D warnings`
- [ ] `pnpm --dir apps/desktop check` (si toca la UI)
- [ ] Prueba manual:

## Riesgos

<!-- Regresiones posibles, límites, deuda que queda. -->

## Checklist

- [ ] Respeta la regla de dependencias (`RULES.md`).
- [ ] No añade secretos ni dependencias sin justificar.
- [ ] Actualiza documentación o ADR si cambia una decisión.
- [ ] Añade tests del comportamiento nuevo (o explica por qué no).
- [ ] No rompe los presupuestos de rendimiento (o lo justifica).
