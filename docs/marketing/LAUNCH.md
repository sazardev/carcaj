# Carcaj · Copys de lanzamiento

Todos los textos están listos para copiar. Ajusta fechas y enlaces antes de
publicar. Enlaces base:

- Web: <https://carcaj.sazardev.stream/>
- Código: <https://github.com/sazardev/carcaj>
- Descargas: <https://github.com/sazardev/carcaj/releases>

## Anuncio (blog / web)

### Carcaj v0.4: muchas fuentes, una interfaz

Durante años, analizar datos ha significado elegir entre un cliente SQL sin
analítica o un servidor enorme que se lleva tus datos a otro sitio. Carcaj
nace de una idea simple: tus datos ya están donde están; lo que falta es una
forma rápida y local de preguntarles.

Carcaj es una app de escritorio (Rust + Tauri) y una CLI que abren archivos,
discos externos y bases de datos en la misma mesa de trabajo. Cada fuente
registrada se consulta por su nombre, como una vista SQL, y se puede unir con
las demás:

```sql
SELECT v.region, sum(v.total) AS total
FROM ventas v
JOIN clientes c ON c.id = v.cliente_id
GROUP BY 1
ORDER BY total DESC;
```

El motor es DuckDB embebido y los resultados viajan como Arrow IPC de punta a
punta: la UI nunca habla con los datos, solo con el core. Eso mantiene la
latencia baja y los datos en tu máquina.

Esta versión trae, entre otras cosas:

- **Federación local** de fuentes: archivos CSV/TSV/JSON/Parquet y tablas
  SQLite en el mismo catálogo.
- **Editor SQL** con resaltado, autocompletado desde el esquema, pestañas,
  historial y favoritas.
- **Resultados** en tabla interactiva, 50 tipos de gráfico 2D/3D y perfil de
  columna.
- **Exportación** a TSV, CSV, JSON, JSONL, Markdown, texto, SQL, Arrow IPC y
  Parquet.
- **CLI completa**: `query` con varios formatos, `shell` interactivo,
  `sources`, `volumes`, workspaces `.carcaj`, `ask` con IA local y `mcp`.
- **Temas y tipografía** configurables, incluidos clásicos de la comunidad
  (Solarized, Gruvbox, Nord, Dracula, Monokai, One Dark, Tokyo Night,
  Catppuccin).

Carcaj es open source bajo MIT OR Apache-2.0 y está disponible para Linux,
macOS y Windows:

```bash
curl -fsSL https://carcaj.sazardev.stream/install.sh | sh
```

Muchas fuentes. Una interfaz. Velocidad de flecha.

## Hilo para X / Twitter

1. Presento Carcaj: análisis de datos local-first. Muchas fuentes, una
   interfaz, velocidad de flecha. 🏹
   Rust + Tauri, open source, Linux/macOS/Windows.
   carcaj.sazardev.stream

2. El problema: tus datos viven en un CSV, un disco externo, una SQLite y mil
   sitios más. Las herramientas o son un cliente SQL sin analítica o un
   servidor que se lleva los datos a otro lado.

3. Carcaj no mueve los datos. Registras una fuente y se consulta por su
   nombre, como una vista SQL:

   SELECT * FROM ventas JOIN clientes USING (id);

   DuckDB embebido, resultados en Arrow IPC.

4. Lo que hay dentro: editor SQL con autocompletado, pestañas, historial,
   tabla interactiva, 50 tipos de gráfico 2D/3D, perfil de columna y
   exportación a CSV/JSON/Markdown/Arrow/Parquet.

5. Y si vives en la terminal:
   carcaj query --format csv "select ..."
   carcaj shell
   carcaj workspace run analisis.carcaj
   carcaj mcp

   El core es el mismo; la UI es opcional.

6. Local-first de verdad: sin nube para analizar tus archivos. IA local
   opcional con Ollama, sin mandar datos fuera.

7. Open source, MIT OR Apache-2.0. Instálalo en un comando:
   curl -fsSL https://carcaj.sazardev.stream/install.sh | sh
   Código: github.com/sazardev/carcaj

## LinkedIn

**Carcaj: análisis de datos local-first, multi-fuente y open source**

Los datos rara vez están en un solo sitio: un CSV aquí, un disco externo allá,
una base SQLite en medio. Las herramientas actuales te obligan a elegir entre
un cliente SQL sin analítica o un servidor que mueve tus datos a otra máquina.

Carcaj es una app de escritorio (Rust + Tauri) y CLI que reúne tus fuentes en
una sola mesa de trabajo, sin mover los datos de su origen. Motor DuckDB
embebido, resultados Arrow IPC y una interfaz rápida con editor SQL,
visualizaciones y exportación.

Es local-first, funciona sin conexión (salvo las fuentes que son remotas por
naturaleza) y es open source bajo MIT OR Apache-2.0.

Disponible para Linux, macOS y Windows:
https://carcaj.sazardev.stream/

#Rust #Tauri #DuckDB #Arrow #DataEngineering #OpenSource #LocalFirst

## Mastodon

Carcaj v0.4 ya está fuera: análisis de datos local-first con Rust + Tauri.
Muchas fuentes (archivos, discos, SQLite), una interfaz, velocidad de flecha.

Editor SQL, 50 tipos de gráfico, CLI completa y temas clásicos de la comunidad.
Open source, MIT OR Apache-2.0.

https://carcaj.sazardev.stream/

#rustlang #opensource #data #localFirst

## Show HN

**Título:** Show HN: Carcaj – local-first, multi-source data analysis in Rust

**Texto:**
Hi HN, I'm building Carcaj, a desktop app and CLI for querying data that is
already on your machine.

You register a source (a CSV/JSON/Parquet file, a SQLite database, a mounted
disk) and it becomes a SQL view under its name, so you can join it with the
rest. The engine is embedded DuckDB and results are Arrow IPC end to end.

The UI is Tauri + React, but the core is Rust with clean architecture and no
UI dependency: the same core powers the CLI (query in several formats, an
interactive shell, workspaces, MCP server).

It is local-first (your data does not leave the machine), open source under
MIT OR Apache-2.0, and available for Linux, macOS and Windows.

Repo: https://github.com/sazardev/carcaj
Site: https://carcaj.sazardev.stream/

Happy to answer anything about the architecture, Arrow, DuckDB or the Tauri
setup.

## Nota de release (GitHub)

### Carcaj v0.4.0

Muchas fuentes. Una interfaz. Velocidad de flecha.

- Federación local de fuentes y catálogo SQLite persistente.
- UI de escritorio con editor SQL, tabla, 50 gráficos y perfil de columna.
- CLI completa: consultas, shell, fuentes, volúmenes, workspaces y MCP.
- IA local opcional (Ollama).
- Temas monocromáticos y clásicos de la comunidad; tipografía y layout
  configurables.

Instalación:

```bash
curl -fsSL https://carcaj.sazardev.stream/install.sh | sh
```

Cambios completos: [CHANGELOG.md](CHANGELOG.md).

## One-liners

- "Muchas fuentes. Una interfaz. Velocidad de flecha."
- "Tus datos no se mueven. Tú decides dónde preguntar."
- "El core, sin la ventana: `carcaj shell`."
- "Local-first no es un eslogan: es que tus datos nunca salen de tu máquina."
