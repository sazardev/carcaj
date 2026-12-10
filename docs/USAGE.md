# Guía de uso · Carcaj

Cómo usar el escritorio, la CLI, la federación de fuentes, la IA local y el
servidor MCP. Para instalar y desarrollar, ver [README](../README.md); para el
diseño, [ARCHITECTURE](../ARCHITECTURE.md) y [STACK](../STACK.md).

## 1. Escritorio

```bash
pnpm --dir apps/desktop tauri dev
```

### Fuentes
- **+ Fuente** abre el formulario: nombre, tipo (`local_file`,
  `object_storage`, `relational_database`, `lakehouse`), ubicación y volumen
  montado opcional.
- **Probar** describe la ubicación antes de registrarla y muestra
  `N tablas · M columnas` o el error. No guarda nada.
- La ubicación nunca lleva credenciales: `postgres://user:pass@host/db` se
  rechaza. Los secretos van al llavero del sistema.
- Una fuente registrada se puede borrar con la `×` de su fila.

### Consultas
- El editor SQL tiene resaltado, autocompletado (palabras clave, funciones,
  fuentes, tablas, columnas `tabla.columna`, rutas y snippets) y atajos
  configurables (`Ctrl/Cmd+Enter` por defecto).
- **Máx. filas** limita el resultado (100–5000 en la UI; el core acepta hasta
  1 000 000).
- Durante una consulta, **Cancelar** interrumpe el motor.
- **Multi-pestaña**: `+` crea otra consulta; cada pestaña conserva su SQL,
  límite, resultado y error. La `×` cierra.
- **Historial** y **Favoritas** se guardan en el navegador; la estrella guarda
  una consulta.

### Resultados
- **Tabla**: selección con ratón/teclado y menú contextual (copiar/descargar
  celda, fila, columna o selección; ver perfil de columna; ver detalles de fila).
- **Gráfico**: 16 tipos (barras, líneas, área, dona, dispersión, histograma,
  caja, heatmap, KPI, radar, sankey, treemap, sunburst, embudo, gauge, velas,
  paralelas, polar, río temático, mapa mundial y 3D). Elige ejes, columnas y
  agregación; las series largas tienen zoom con rueda y slider.
- **Estadística**: n, nulos, distintos, mín, p25, mediana, media, p75, máx y
  desviación por columna.

### Exportar
- Tabla completa o selección: TSV, CSV, JSON, JSONL, Markdown, texto, SQL,
  Arrow IPC y Parquet (copiar o descargar según el formato).
- Gráfico: PNG, SVG (no en 3D), PDF, copiar imagen y copiar/descargar datos TSV.

### Workspace `.carcaj`
**Guardar workspace** descarga un JSON con las fuentes y la consulta activa;
**Abrir workspace** lo restaura y registra las fuentes que falten. Es
versionable en Git y no contiene secretos.

## 2. Federación de fuentes

Cada fuente registrada se expone en SQL con su nombre:

```sql
SELECT * FROM ventas;
```

- Archivos locales: CSV/TSV/TXT (`read_csv_auto`), JSON/JSONL
  (`read_json_auto`) y Parquet (`read_parquet`), según la extensión.
- Bases SQLite: cada tabla como `fuente.tabla`.

```sql
SELECT c.segmento, sum(v.total)
FROM ventas v
JOIN clientes c ON c.cliente_id = v.cliente_id
JOIN crm.clientes s ON s.id = c.cliente_id
GROUP BY 1;
```

Las fuentes remotas (`s3://`, `postgres://`, `iceberg://`…) se omiten hasta que
lleguen sus conectores; una fuente rota no rompe las demás consultas.

## 3. CLI

```bash
cargo run -p carcaj-cli -- --help
```

| Comando | Qué hace |
| --- | --- |
| `carcaj doctor` | Estado del core y su flavor |
| `carcaj sources add --name ventas --kind local-file --location /data/ventas.csv` | Registra una fuente |
| `carcaj sources list` / `sources remove <id>` | Lista / elimina |
| `carcaj sources search ventas` | Busca fuentes por texto |
| `carcaj sources schema ventas` | Tablas y columnas por nombre o id |
| `carcaj sources test --kind local-file --location /data/ventas.csv` | Prueba una ubicación sin registrarla |
| `carcaj query "SELECT 42"` | Consulta con tabla |
| `carcaj query --format json "SELECT 42"` | Salida `json`, `jsonl`, `ipc`, `csv`, `tsv` o `markdown` |
| `carcaj query --file consulta.sql` / `--file -` | Lee el SQL de un archivo o de stdin |
| `carcaj query --max-rows 5000 "..."` | Límite de filas |
| `carcaj query --explain "SELECT ..."` | Plan de ejecución |
| `carcaj shell` | Shell interactivo (ver abajo) |
| `carcaj volumes` | Discos, USB y shares montados |
| `carcaj workspace save w.carcaj --sql "SELECT ..."` | Guarda fuentes + SQL |
| `carcaj workspace open w.carcaj` | Registra las fuentes e imprime el SQL |
| `carcaj workspace run w.carcaj` | Registra las fuentes y ejecuta el SQL |
| `carcaj ask "¿qué es un puerto?"` | IA local |
| `carcaj ask --sql "top ventas por región"` | SQL sugerido con el catálogo |
| `carcaj mcp` | Servidor MCP por stdio |

El catálogo vive en `XDG_DATA_HOME/carcaj/carcaj.db` o en `--db` /
`CARCAJ_DB`.

### Shell interactivo

`carcaj shell` abre un prompt SQL multi-línea (la consulta se ejecuta al
terminar la línea con `;`). Meta-comandos:

| Comando | Qué hace |
| --- | --- |
| `\sources` | Lista las fuentes |
| `\schema <fuente>` | Tablas y columnas |
| `\volumes` | Volúmenes montados |
| `\format <formato>` | Cambia la salida (`table`, `json`, `csv`, …) |
| `\maxrows <n\|off>` | Límite de filas por consulta |
| `\help` / `\q` | Ayuda / salir |

## 4. IA local

Carcaj usa **Ollama** en `http://127.0.0.1:11434`; no envía datos a la nube.

```bash
ollama serve
ollama pull qwen2.5:0.5b
carcaj ask "resume qué es Arrow"
carcaj ask --sql "ventas por región con los clientes activos"
```

- `CARCAJ_OLLAMA_URL` cambia el endpoint.
- `CARCAJ_MODEL` o `--model` eligen el modelo (por defecto `qwen2.5:0.5b`).
- Sin servidor o modelo, el comando falla con un error claro.

## 5. MCP

`carcaj mcp` habla JSON-RPC 2.0 sobre stdio (una línea por mensaje), el
transporte estándar de los agentes MCP.

Herramientas: `carcaj_info`, `list_sources`, `add_source`, `remove_source`,
`search_sources`, `describe_source`, `run_query`, `ask_ai`, `suggest_sql`.

Ejemplo de sesión:

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"agent","version":"1"}}}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"run_query","arguments":{"sql":"SELECT 42 AS answer"}}}
```

Configuración típica de un agente (stdio):

```json
{
  "mcpServers": {
    "carcaj": {
      "command": "carcaj",
      "args": ["mcp"],
      "env": { "CARCAJ_DB": "/home/user/.local/share/carcaj/carcaj.db" }
    }
  }
}
```

## 6. Solución de problemas

| Síntoma | Causa / solución |
| --- | --- |
| "El core no está disponible" en el navegador | La UI sin Tauri usa datos de ejemplo; abre `tauri dev` |
| "No se pudo dibujar el gráfico" | El webview no tiene WebGL; los gráficos 3D lo necesitan |
| `read_json_auto` / `read_parquet` no existe | Usa un build actual: las extensiones `json` y `parquet` van incluidas |
| Solo aparecen 10 000 filas | Límite por defecto del core; sube `--max-rows` |
| La consulta no ve la fuente | Revisa el nombre exacto y que la ruta exista |
| `ask` falla | Arranca `ollama serve` y descarga un modelo |
