# SPEC · Carcaj

- **Estado:** fundación con primer corte vertical (v0.1)
- **Fecha:** 2026-12-06
- **Nombre:** Carcaj (del español: la aljaba que guarda muchas flechas)

## 1. Resumen

Carcaj es una aplicación de escritorio para **explorar, consultar y buscar datos
que viven en muchos lugares**, sin moverlos de su origen: archivos locales
(Parquet, CSV, JSON, Arrow), almacenamiento compatible con S3, bases
relacionales (PostgreSQL, MySQL, SQLite) y lakehouses (Iceberg, Delta Lake).

La prioridad absoluta es la **velocidad percibida**: abrir, ver, filtrar y
buscar debe sentirse instantáneo incluso con datasets que no caben en memoria.

## 2. Problema

El analista técnico pasa el día saltando entre:

- un cliente SQL para la base de datos;
- una terminal con `duckdb`/`pandas` para el archivo pesado;
- un explorador de objetos para S3;
- un notebook para transformar;
- una hoja de cálculo para mirar el resultado.

Cada salto rompe el contexto y cada herramienta pesada exige subir los datos a
otro sitio. Carcaj propone un único escritorio local, rápido y multi-fuente.

## 3. Principios de producto

1. **Local-first.** Todo funciona sin conexión salvo las fuentes que son remotas
   por naturaleza. Sin telemetría por defecto.
2. **Cero copia cuando se pueda.** El motor lee el dato donde está y empuja
   filtros y agregaciones (predicate/projection pushdown).
3. **El core no sabe de UI.** La interfaz es un shell reemplazable.
4. **La UI no sabe de datos.** Nunca abre una conexión; solo habla con el core.
5. **Todo se mide.** Una optimización sin benchmark es una opinión.
6. **Seguro por defecto.** Credenciales en el llavero del sistema, permisos
   mínimos, dependencias auditadas.
7. **Extensible por puertos.** Cada motor o fuente nueva es un adaptador, no un
   `if` en el dominio.

## 4. Usuarios

| Persona | Necesita |
| --- | --- |
| Analista de datos | Mirar, filtrar y agregar rápido sin montar un cluster |
| Desarrollador backend | Inspeccionar el esquema y el contenido de una base o archivo |
| Ingeniero / científico | Explorar Parquet enormes sin cargarlos completos en RAM |
| Equipo pequeño (futuro) | Compartir catálogo y consultas sin mover los datos |

## 5. Casos de uso

### v0 (fundación)

- Registrar una fuente y verla en el catálogo.
- Listar, buscar y eliminar fuentes.
- Ejecutar una consulta SQL contra el core y recibir resultados.
- Buscar texto completo sobre los metadatos indexados.
- Usar el core sin UI desde la CLI.

### v1 (primer producto usable)

- Conectar archivos locales, S3, PostgreSQL, MySQL, SQLite, Iceberg y Delta.
- Explorador de esquema y preview paginado.
- Editor SQL con historial y resultados en una tabla de alto rendimiento.
- Búsqueda full-text sobre el catálogo y sobre columnas indexadas.
- Exportar resultados (CSV, Parquet, Arrow IPC).
- Guardar consultas favoritas.

### Futuro

- Notebooks y dashboards embebidos.
- Perfiles y compartición del catálogo.
- Plugins de terceros.
- Asistente/IA local opcional (off por defecto).

### Estado de la fundación

- [x] Catálogo SQLite persistente (`catalog_sqlite`).
- [x] Ejecución SQL con `DuckDB` (`query_duckdb`).
- [x] Codificación Arrow IPC (`QueryResult::to_ipc`).
- [x] Shell CLI headless (`carcaj-cli`).
- [ ] Índice Tantivy (hoy hay un adaptador en memoria).
- [x] UI de consulta (editor SQL, tabla Arrow, fuentes y búsqueda).

## 6. Requisitos funcionales

| ID | Requisito | Versión | Estado |
| --- | --- | --- | --- |
| FR-001 | Registrar fuentes locales de archivos y carpetas | v1 | pendiente |
| FR-002 | Registrar fuentes S3-compatibles (credenciales en llavero) | v1 | pendiente |
| FR-003 | Registrar PostgreSQL, MySQL y SQLite | v1 | pendiente |
| FR-004 | Registrar Iceberg y Delta Lake | v1 | pendiente |
| FR-005 | Catálogo persistente de fuentes (metadatos) | v0 | hecho (SQLite) |
| FR-006 | Ejecutar SQL sobre el motor embebido | v0 | hecho (DuckDB) |
| FR-007 | Búsqueda sobre metadatos indexados | v0 | parcial (memoria; Tantivy pendiente) |
| FR-008 | Resultados en Arrow IPC desde el core | v0 | parcial (la UI aún no los consume) |
| FR-009 | Shell CLI que usa solo `carcaj-core` | v0 | hecho |
| FR-010 | Tabla de resultados virtualizada y paginada | v1 | pendiente |
| FR-011 | Historial y favoritos de consultas | v1 | hecho (UI) |
| FR-012 | Exportar resultados | v1 | hecho (CSV, TSV, JSON, JSONL, Markdown, SQL, Arrow IPC y Parquet) |
| FR-013 | Federar las fuentes registradas en el motor | v1 | hecho (local; remoto en diseño) |
| FR-014 | Detectar discos externos, USB y shares montados | v1 | parcial (selector de volumen en la UI) |
| FR-015 | Conector SQLite (tablas por esquema de fuente) | v1 | hecho |
| FR-016 | Cancelar consultas en ejecución | v1 | hecho |
| FR-017 | Autocompletado SQL desde catálogo y esquema | v1 | hecho |
| FR-018 | Multi-pestaña de consultas | v1 | hecho |
| FR-019 | Workspace reproducible `.carcaj` | v1 | hecho |
| FR-020 | Gráficos 2D/3D y export SVG/Parquet | v1 | hecho |
| FR-021 | Servidor MCP para agentes | v1 | hecho |
| FR-022 | IA local opcional (Ollama) | v1 | hecho (CLI/MCP) |
| FR-023 | Salida JSON/JSONL en la CLI | v1 | hecho |

## 7. Requisitos no funcionales

Los objetivos son presupuestos iniciales; se ajustan con benchmarks reales.

| ID | Requisito | Objetivo |
| --- | --- | --- |
| NFR-001 | Arranque en frío | < 1.5 s en hardware medio |
| NFR-002 | Primera página de un Parquet local | < 100 ms p95 |
| NFR-003 | Interacción con la tabla | 60 fps con 100k filas visibles |
| NFR-004 | Memoria | Streaming; nunca cargar el dataset completo en la UI |
| NFR-005 | Multiplataforma | Linux, macOS y Windows |
| NFR-006 | Offline | Todo salvo fuentes remotas funciona sin red |
| NFR-007 | Seguridad | Sin secretos en claro; CSP; dependencias auditadas |
| NFR-008 | Accesibilidad | Navegación por teclado y contraste AA |
| NFR-009 | Internacionalización | UI en español e inglés |
| NFR-010 | Separación | `carcaj-core` compila y funciona sin Tauri ni React |

## 8. Modelo de datos (alto nivel)

```text
Source (id, name, kind, location, secrets_ref?)
  └── Schema (columns, types, statistics?)
Query (id, source_ids[], sql, created_at, duration_ms)
  └── ResultPage (query_id, offset, columns, rows, ipc_bytes)
SavedQuery (id, name, sql, tags[])
```

El catálogo vive en SQLite. Los datos **nunca** se copian al catálogo: solo
metadatos, esquema y referencias a secretos.

## 9. Seguridad y privacidad

- Credenciales en el llavero del sistema operativo, nunca en archivos planos.
- Logs redactados; nunca se registran filas ni secretos.
- Telemetría desactivada por defecto.
- Superficie Tauri mínima: CSP estricta y capabilities explícitas.
- Toda consulta a una fuente remota es iniciada por el usuario.
- Dependencias auditadas en CI (`cargo-deny`, `cargo-audit`, `gitleaks`).

## 10. Fuera de alcance (v0)

- Multiusuario y servidor central.
- Dashboards, notebooks y colaboración.
- Plugins de terceros.
- Asistente con IA.
- Procesamiento distribuido (Spark, ClickHouse cluster).

## 11. Métricas de éxito

- Tiempo hasta la primera consulta: < 2 minutos desde la instalación.
- p95 de primera página por debajo de los presupuestos de la sección 7.
- Un desarrollador nuevo puede compilar y correr las pruebas en < 15 minutos.
- Cero secretos o datos de usuario en logs durante las pruebas de seguridad.

## 12. Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| La UI se vuelve el cuello de botella | Arrow IPC, paginación, virtualización, presupuesto de 60 fps |
| DuckDB no cubre una fuente | Adaptador propio detrás del puerto; el dominio no cambia |
| Compilación lenta por dependencias pesadas | Feature flags, `sccache`, perfil de dev optimizado |
| Fugas de credenciales | Llavero, gitleaks, revisión obligatoria, deny |
| Acoplamiento UI/core | Regla de dependencias verificada en CI y en revisión de PR |

## 13. Glosario

- **Core:** todo el código Rust sin UI que implementa el producto.
- **Shell:** capa exterior que usa el core (Tauri, CLI, futuro daemon).
- **Fuente:** sistema externo del que se leen datos.
- **Puerto:** trait del dominio/aplicación que define lo que se necesita.
- **Adaptador:** implementación de un puerto para una tecnología concreta.
- **Arrow IPC:** formato binario columnar de intercambio entre core y UI.
