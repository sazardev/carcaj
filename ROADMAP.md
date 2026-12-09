# ROADMAP · Carcaj

Plan para ser el mejor workspace de datos local, multi-fuente y privado.
No se compite en todo a la vez: se eligen tres ejes y se gana en ellos.

## Ejes (la tesis)

1. **Velocidad de exploración local multi-fuente**: del dato disperso al
   resultado entendido en segundos.
2. **Privacidad real**: sin servidor, sin telemetría, apto para air-gapped.
3. **Profundidad analítica de analista**: SQL, perfilado, gráficos, export.

**Estrella polar:** tiempo hasta el primer insight (objetivo: < 30 s desde la
descarga).

## Fase 0 · Fundamento (P0)

- [x] Catálogo SQLite persistente y búsqueda sobre metadatos.
- [x] Motor DuckDB embebido con Arrow IPC de punta a punta.
- [x] CLI headless (`doctor`, `sources`, `query`).
- [x] 16 tipos de gráfico 2D/3D, perfilado y estadística.
- [x] Exportación (TSV, CSV, JSON, JSONL, Markdown, SQL, Arrow, Parquet,
      PNG/SVG/PDF) e historial/favoritas.
- [x] Federación de fuentes locales como vistas SQL (`SELECT * FROM ventas`).
- [x] Conector SQLite: tablas expuestas como `fuente.tabla`.
- [ ] Conectores: S3, PostgreSQL, MySQL, Iceberg, Delta.
- [x] Probar una fuente antes de registrarla (tablas y columnas).
- [ ] Gestión de conexiones: SSH/TLS y secretos en el llavero del SO.
- [x] Autocompletado SQL desde catálogo y esquema.
- [ ] Empaquetado multiplataforma firmado, updater, Homebrew/AUR/winget.
- [x] Cancelación de consultas en ejecución.
- [ ] Límites de tiempo y memoria configurables.

**Criterio de aceptación:** un usuario instala Carcaj, conecta un Parquet local
y un Postgres, hace un join y exporta, sin tocar una terminal.

## Fase 1 · Velocidad (medible)

Presupuestos verificados en CI y publicados:

| Métrica | Objetivo |
| --- | --- |
| Arranque en frío (p95) | < 800 ms |
| Abrir 1 GB Parquet + primera página | < 150 ms |
| Join 1M filas CSV × Parquet | < 1 s |
| Construcción de gráfico, 100k filas | < 50 ms |
| Render ECharts (p95) | < 100 ms |
| Memoria con 10M filas | < 500 MB |

Trabajo:
- [ ] Benchmarks de rendimiento en CI (criterion + benchmark de UI).
- [ ] Paginación real y pushdown de `LIMIT`/proyección.
- [ ] Caché de metadatos de archivos y de esquemas.
- [ ] Caché de resultados por consulta.
- [ ] Pool de trabajo bloqueante separado del hilo UI (ya existe el patrón).
- [x] Optimizar `buildThemeRiverData` y `summarizeColumns` (−72 % y −54 % con
      100k filas) y eliminar desbordes de pila en agregados.
- [ ] Presupuesto de tamaño de bundle y carga diferida de módulos pesados.

## Fase 2 · Potencia analítica

- [ ] Explorador de esquema y preview paginado por tabla.
- [ ] Iceberg y Delta Lake (el foso futuro).
- [ ] `EXPLAIN` visual y detección de consultas lentas.
- [ ] Dashboards ligeros guardados como archivo (sin servidor).
- [x] IA local opcional (Ollama): preguntas y SQL con contexto del catálogo en
      CLI/MCP. Pendiente el panel en la UI.
- [x] Servidor MCP (`carcaj mcp`) para que un agente controle el core.
- [ ] Explicar consultas y sugerir gráficos con la IA local.
- [ ] API de plugins para conectores de comunidad.
- [ ] Vistas materializadas temporales dentro de la sesión.

## Fase 3 · Utilidad y flujo

- [x] Paleta de comandos y atajos configurables.
- [x] Workspace reproducible `.carcaj` (fuentes y consulta;
      versionable en Git).
- [x] Snippets y plantillas de consulta.
- [x] CLI con salida JSON/JSONL para pipelines y agentes.
- [ ] Onboarding de 10 segundos: arrastrar un archivo y ver esquema, perfil,
      gráfico y export.
- [x] Multi-pestaña de consultas.
- [x] Sesiones recientes (pestañas y SQL restaurados al abrir).

## Fase 4 · Diferenciación y prueba

- [ ] Benchmark público reproducible contra clientes SQL, GUIs de DuckDB y
      BI en tareas reales (abrir 1 GB, join multi-fuente, p95, render,
      export).
- [ ] Página comparativa honesta y casos de uso (banca, salud, legal,
      gobierno, air-gapped).
- [ ] Documentación, dataset de demo y vídeos cortos.

## Lo que NO se hace

- Administración de servidores de BD (pgAdmin, Navicat).
- Colaboración en tiempo real, RBAC, alertas o semantic layer (Metabase,
  Superset, Power BI).
- Cerrar el core: se mantiene MIT/Apache-2.0.
- IA que envíe datos a la nube.
- Perseguir cada tipo de gráfico de ECharts.

## Métricas de éxito

| Métrica | Objetivo |
| --- | --- |
| Tiempo hasta primer insight | < 30 s |
| Arranque en frío | < 800 ms p95 |
| Consulta 1M filas join | < 1 s |
| Crashes / sesiones | < 0,5 % |
| Retención a 7 días | > 40 % |
| Comunidad | estrellas, forks, issues resueltos |

## Secuencia

1. **Ahora:** conectores + autocompletado + empaquetado + cancelación.
2. **Después:** federación multi-fuente + benchmark público + Iceberg/Delta.
3. **Luego:** IA local opcional + plugins + dashboards ligeros.
