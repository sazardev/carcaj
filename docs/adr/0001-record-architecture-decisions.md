# ADR-0001 · Registrar decisiones con ADRs

- **Estado:** aceptado
- **Fecha:** 2026-12-06
- **Contexto:** Carcaj toma decisiones estructurales (capas, motores, frontera
  de datos, empaquetado) que deben sobrevivir a las personas y a las modas.
- **Decisión:** toda decisión arquitectónica relevante se documenta como un
  Architecture Decision Record en `docs/adr/`, numerado y en estado
  `propuesto | aceptado | rechazado | supersedido`.
- **Consecuencias:** el historial es legible; cambiar de opinión requiere un
  ADR nuevo que supersede al anterior, no reescribir el pasado.
- **Alternativas:** comentarios en el código (se pierden) o un wiki (se
  desincroniza del repo).

## Plantilla

```markdown
# ADR-NNNN · Título

- **Estado:** propuesto | aceptado | rechazado | supersedido por ADR-NNNN
- **Fecha:** YYYY-MM-DD
- **Contexto:** qué problema o fuerza motiva la decisión.
- **Decisión:** qué se hace.
- **Consecuencias:** qué gana y qué pierde el proyecto.
- **Alternativas:** qué se descartó y por qué.
```
