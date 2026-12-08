//! MCP tools: the core exposed to agents.

use carcaj_core::{Carcaj, Query, SourceKind};
use serde_json::{Value, json};

pub(crate) fn run_tool(core: &Carcaj, name: &str, arguments: &Value) -> Result<String, String> {
    match name {
        "carcaj_info" => info(core),
        "list_sources" => list_sources(core),
        "add_source" => add_source(core, arguments),
        "remove_source" => remove_source(core, arguments),
        "search_sources" => search_sources(core, arguments),
        "describe_source" => describe_source(core, arguments),
        "run_query" => run_query(core, arguments),
        "ask_ai" => ask_ai(arguments),
        "suggest_sql" => suggest_sql(core, arguments),
        other => Err(format!("unknown tool: {other}")),
    }
}

fn info(core: &Carcaj) -> Result<String, String> {
    let sources = core.catalog().list().map_err(error_text)?;

    Ok(format!(
        "carcaj {} · flavor {} · {} fuentes",
        Carcaj::VERSION,
        Carcaj::flavor(),
        sources.len()
    ))
}

fn list_sources(core: &Carcaj) -> Result<String, String> {
    let sources = core.catalog().list().map_err(error_text)?;
    let entries = sources
        .iter()
        .map(|source| {
            json!({
                "id": source.id().to_string(),
                "name": source.name(),
                "kind": source.kind().as_str(),
                "location": source.location(),
            })
        })
        .collect::<Vec<_>>();

    serde_json::to_string(&entries).map_err(|error| error.to_string())
}

fn add_source(core: &Carcaj, arguments: &Value) -> Result<String, String> {
    let source_name = string_arg(arguments, "name")?;
    let kind = string_arg(arguments, "kind")?;
    let location = string_arg(arguments, "location")?;
    let kind = SourceKind::try_from(kind.as_str()).map_err(|error| error.to_string())?;
    let source = core
        .catalog()
        .register(source_name, kind, location)
        .map_err(error_text)?;

    Ok(source.id().to_string())
}

fn remove_source(core: &Carcaj, arguments: &Value) -> Result<String, String> {
    let id = string_arg(arguments, "id")?;
    let id = id
        .parse::<carcaj_core::SourceId>()
        .map_err(|error| error.to_string())?;
    let removed = core.catalog().remove(id).map_err(error_text)?;

    Ok(removed.to_string())
}

fn search_sources(core: &Carcaj, arguments: &Value) -> Result<String, String> {
    let text = string_arg(arguments, "text")?;
    let query = carcaj_core::SearchQuery::new(text).map_err(error_text)?;
    let hits = core.search().search(&query).map_err(error_text)?;
    let entries = hits
        .iter()
        .map(|hit| {
            json!({
                "sourceId": hit.source_id().to_string(),
                "title": hit.title(),
                "snippet": hit.snippet(),
            })
        })
        .collect::<Vec<_>>();

    serde_json::to_string(&entries).map_err(|error| error.to_string())
}

fn describe_source(core: &Carcaj, arguments: &Value) -> Result<String, String> {
    let id = string_arg(arguments, "id")?;
    let source = core
        .catalog()
        .list()
        .map_err(error_text)?
        .into_iter()
        .find(|source| source.id().to_string() == id)
        .ok_or_else(|| "source not found".to_owned())?;
    let tables = core.query().describe(&source).map_err(error_text)?;
    let entries = tables
        .iter()
        .map(|table| {
            json!({
                "name": table.name(),
                "columns": table.columns().iter().map(|column| json!({
                    "name": column.name(),
                    "type": column.data_type(),
                })).collect::<Vec<_>>(),
            })
        })
        .collect::<Vec<_>>();

    serde_json::to_string(&entries).map_err(|error| error.to_string())
}

fn run_query(core: &Carcaj, arguments: &Value) -> Result<String, String> {
    let sql = string_arg(arguments, "sql")?;
    let mut query = Query::new(sql).map_err(error_text)?;
    if let Some(max_rows) = arguments.get("max_rows").and_then(Value::as_u64) {
        query = query
            .with_max_rows(usize::try_from(max_rows).map_err(|error| error.to_string())?)
            .map_err(error_text)?;
    }
    let result = core.query().execute(&query).map_err(error_text)?;

    result_json(&result)
}

fn ask_ai(arguments: &Value) -> Result<String, String> {
    let question = string_arg(arguments, "question")?;
    let ai = carcaj_core::local_ai(None).map_err(error_text)?;

    ai.ask(&question).map_err(error_text)
}

fn suggest_sql(core: &Carcaj, arguments: &Value) -> Result<String, String> {
    let question = string_arg(arguments, "question")?;
    let context = core
        .catalog()
        .list()
        .map_err(error_text)?
        .iter()
        .map(|source| format!("- {} ({})", source.name(), source.kind().as_str()))
        .collect::<Vec<_>>()
        .join("\n");
    let ai = carcaj_core::local_ai(None).map_err(error_text)?;

    ai.suggest_sql(&question, &context).map_err(error_text)
}

fn string_arg(arguments: &Value, key: &str) -> Result<String, String> {
    arguments
        .get(key)
        .and_then(Value::as_str)
        .map(ToOwned::to_owned)
        .ok_or_else(|| format!("missing string argument: {key}"))
}

// `map_err` passes the error by value; a reference would force closures.
#[allow(clippy::needless_pass_by_value)]
fn error_text(error: carcaj_core::DomainError) -> String {
    error.to_string()
}
fn result_json(result: &carcaj_core::QueryResult) -> Result<String, String> {
    let mut buffer = Vec::new();
    let mut writer = arrow_json::ArrayWriter::new(&mut buffer);
    for batch in result.batches() {
        writer.write(batch).map_err(|error| error.to_string())?;
    }
    writer.finish().map_err(|error| error.to_string())?;

    Ok(String::from_utf8_lossy(&buffer).into_owned())
}

pub(crate) fn tools() -> Value {
    json!([
        {
            "name": "carcaj_info",
            "description": "Versión, flavor y número de fuentes del core Carcaj.",
            "inputSchema": { "type": "object", "properties": {} }
        },
        {
            "name": "list_sources",
            "description": "Lista las fuentes registradas (JSON).",
            "inputSchema": { "type": "object", "properties": {} }
        },
        {
            "name": "add_source",
            "description": "Registra una fuente. Devuelve su id.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "name": { "type": "string" },
                    "kind": {
                        "type": "string",
                        "enum": ["local_file", "object_storage", "relational_database", "lakehouse"]
                    },
                    "location": { "type": "string" }
                },
                "required": ["name", "kind", "location"]
            }
        },
        {
            "name": "remove_source",
            "description": "Elimina una fuente por id.",
            "inputSchema": {
                "type": "object",
                "properties": { "id": { "type": "string" } },
                "required": ["id"]
            }
        },
        {
            "name": "search_sources",
            "description": "Busca texto en los metadatos de las fuentes.",
            "inputSchema": {
                "type": "object",
                "properties": { "text": { "type": "string" } },
                "required": ["text"]
            }
        },
        {
            "name": "describe_source",
            "description": "Tablas y columnas que expone una fuente.",
            "inputSchema": {
                "type": "object",
                "properties": { "id": { "type": "string" } },
                "required": ["id"]
            }
        },
        {
            "name": "run_query",
            "description": "Ejecuta SQL de solo lectura y devuelve las filas como JSON.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "sql": { "type": "string" },
                    "max_rows": { "type": "integer", "minimum": 1 }
                },
                "required": ["sql"]
            }
        },
        {
            "name": "ask_ai",
            "description": "Pregunta a un modelo de IA local (Ollama) sin enviar datos a la nube.",
            "inputSchema": {
                "type": "object",
                "properties": { "question": { "type": "string" } },
                "required": ["question"]
            }
        },
        {
            "name": "suggest_sql",
            "description": "Genera SQL a partir de una petición y del catálogo de fuentes.",
            "inputSchema": {
                "type": "object",
                "properties": { "question": { "type": "string" } },
                "required": ["question"]
            }
        }
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn core() -> (tempfile::TempDir, Carcaj) {
        let directory = tempfile::tempdir().unwrap();
        let core = Carcaj::open(directory.path().join("carcaj.db")).unwrap();

        (directory, core)
    }

    #[test]
    fn lists_the_tools() {
        let tools_value = tools();
        let names = tools_value
            .as_array()
            .unwrap()
            .iter()
            .map(|tool| tool["name"].as_str().unwrap())
            .collect::<Vec<_>>();

        assert!(names.contains(&"run_query"));
        assert!(names.contains(&"describe_source"));
        assert!(names.contains(&"ask_ai"));
    }

    #[test]
    fn runs_sql_through_a_tool() {
        let (_directory, core) = core();

        let text = run_tool(&core, "run_query", &json!({ "sql": "SELECT 42 AS answer" })).unwrap();

        assert!(text.contains("42"));
    }

    #[test]
    fn registers_and_lists_sources() {
        let (directory, core) = core();
        let csv = directory.path().join("ventas.csv");
        std::fs::write(&csv, "n\n1\n").unwrap();

        run_tool(
            &core,
            "add_source",
            &json!({ "name": "ventas", "kind": "local_file", "location": csv.to_str().unwrap() }),
        )
        .unwrap();

        let listed = run_tool(&core, "list_sources", &Value::Null).unwrap();
        assert!(listed.contains("ventas"));
    }
}
