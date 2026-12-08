//! Headless Carcaj shell.
//!
//! Proves that the core runs without Tauri or React: persistent catalog,
//! `DuckDB` queries and Arrow IPC output.

use std::error::Error;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::ExitCode;

use carcaj_core::arrow::util::pretty::print_batches;
use carcaj_core::{Carcaj, Query, SourceId, SourceKind};
use clap::{Parser, Subcommand, ValueEnum};

mod mcp;
mod mcp_tools;

#[derive(Debug, Parser)]
#[command(
    name = "carcaj",
    version,
    about = "Análisis de datos local, multi-fuente y veloz"
)]
struct Cli {
    /// Catálogo SQLite (por defecto `XDG_DATA_HOME/carcaj/carcaj.db`).
    #[arg(long, global = true, env = "CARCAJ_DB", value_name = "PATH")]
    db: Option<PathBuf>,

    #[command(subcommand)]
    command: Option<Command>,
}

#[derive(Debug, Subcommand)]
enum Command {
    /// Comprueba que el core arranca y muestra su estado.
    Doctor,
    /// Gestiona las fuentes registradas.
    Sources {
        #[command(subcommand)]
        command: SourcesCommand,
    },
    /// Ejecuta una consulta SQL (con guarda contra escrituras accidentales).
    Query {
        /// SQL a ejecutar.
        sql: String,
        /// Formato de salida.
        #[arg(long, value_enum, default_value = "table")]
        format: OutputFormat,
        /// Máximo de filas devueltas.
        #[arg(long, value_name = "N")]
        max_rows: Option<usize>,
        /// Filas a saltar antes de devolver resultados.
        #[arg(long, value_name = "N", default_value_t = 0)]
        offset: usize,
    },
    /// Sirve el core por MCP (JSON-RPC sobre stdio) para que un agente lo controle.
    Mcp,
    /// Pregunta a un modelo de IA local (Ollama).
    Ask {
        /// Pregunta o instrucción.
        question: String,
        /// Modelo de Ollama (por defecto `CARCAJ_MODEL` o qwen2.5:0.5b).
        #[arg(long)]
        model: Option<String>,
        /// Genera SQL a partir de la pregunta y el catálogo.
        #[arg(long)]
        sql: bool,
    },
}

#[derive(Debug, Subcommand)]
enum SourcesCommand {
    /// Lista las fuentes registradas.
    List,
    /// Registra una fuente.
    Add {
        /// Nombre visible.
        #[arg(long)]
        name: String,
        /// Familia de la fuente.
        #[arg(long, value_enum)]
        kind: SourceKindArg,
        /// Ruta, URL sin credenciales o etiqueta de conexión.
        #[arg(long)]
        location: String,
    },
    /// Elimina una fuente por id.
    Remove {
        /// Identificador UUID de la fuente.
        id: String,
    },
}

#[derive(Debug, Clone, Copy, ValueEnum)]
enum SourceKindArg {
    LocalFile,
    ObjectStorage,
    RelationalDatabase,
    Lakehouse,
}

impl From<SourceKindArg> for SourceKind {
    fn from(value: SourceKindArg) -> Self {
        match value {
            SourceKindArg::LocalFile => Self::LocalFile,
            SourceKindArg::ObjectStorage => Self::ObjectStorage,
            SourceKindArg::RelationalDatabase => Self::RelationalDatabase,
            SourceKindArg::Lakehouse => Self::Lakehouse,
        }
    }
}

#[derive(Debug, Clone, Copy, ValueEnum)]
enum OutputFormat {
    /// Tabla legible por humanos.
    Table,
    /// Stream Arrow IPC binario por stdout.
    Ipc,
    /// Array JSON de filas.
    Json,
    /// Una fila JSON por línea (JSONL).
    Jsonl,
}

fn main() -> ExitCode {
    match run(Cli::parse()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("carcaj: {error}");
            ExitCode::FAILURE
        }
    }
}

fn run(cli: Cli) -> Result<(), Box<dyn Error>> {
    let db = cli.db.unwrap_or_else(default_db_path);
    if let Some(parent) = db.parent().filter(|parent| !parent.as_os_str().is_empty()) {
        std::fs::create_dir_all(parent)?;
    }
    let core = Carcaj::open(&db)?;

    match cli.command.unwrap_or(Command::Doctor) {
        Command::Doctor => doctor(&core, &db),
        Command::Sources { command } => sources(&core, command),
        Command::Query {
            sql,
            format,
            max_rows,
            offset,
        } => run_query(&core, &sql, format, max_rows, offset),
        Command::Mcp => mcp::serve(&core),
        Command::Ask {
            question,
            model,
            sql,
        } => run_ask(&core, &question, model.as_deref(), sql),
    }
}

fn run_ask(
    core: &Carcaj,
    question: &str,
    model: Option<&str>,
    sql: bool,
) -> Result<(), Box<dyn Error>> {
    let ai = carcaj_core::local_ai(model)?;
    let answer = if sql {
        let context = core
            .catalog()
            .list()?
            .iter()
            .map(|source| {
                format!(
                    "- {} ({}) en {}",
                    source.name(),
                    source.kind().as_str(),
                    source.location()
                )
            })
            .collect::<Vec<_>>()
            .join("\n");
        ai.suggest_sql(question, &context)?
    } else {
        ai.ask(question)?
    };
    println!("{answer}");

    Ok(())
}

fn doctor(core: &Carcaj, db: &Path) -> Result<(), Box<dyn Error>> {
    let sources = core.catalog().list()?;
    println!("carcaj {}", Carcaj::VERSION);
    println!("architecture: clean / ports and adapters");
    println!("flavor: {}", Carcaj::flavor());
    println!("catalog: {}", db.display());
    println!("sources: {}", sources.len());
    println!("core: ok");

    Ok(())
}

fn sources(core: &Carcaj, command: SourcesCommand) -> Result<(), Box<dyn Error>> {
    match command {
        SourcesCommand::List => {
            let sources = core.catalog().list()?;

            if sources.is_empty() {
                println!("no hay fuentes registradas");
            }
            for source in sources {
                println!(
                    "{}\t{}\t{}\t{}",
                    source.id(),
                    source.kind().as_str(),
                    source.name(),
                    source.location()
                );
            }
        }
        SourcesCommand::Add {
            name,
            kind,
            location,
        } => {
            let source = core.catalog().register(name, kind.into(), location)?;
            println!("{}", source.id());
        }
        SourcesCommand::Remove { id } => {
            let id: SourceId = id.parse()?;
            let removed = core.catalog().remove(id)?;
            println!(
                "{}",
                if removed {
                    "fuente eliminada"
                } else {
                    "la fuente no existía"
                }
            );
        }
    }

    Ok(())
}

fn run_query(
    core: &Carcaj,
    sql: &str,
    format: OutputFormat,
    max_rows: Option<usize>,
    offset: usize,
) -> Result<(), Box<dyn Error>> {
    let mut query = Query::new(sql)?;
    if let Some(max_rows) = max_rows {
        query = query.with_max_rows(max_rows)?;
    }
    query = query.with_offset(offset);

    let result = core.query().execute(&query)?;

    if result.is_truncated() {
        eprintln!("aviso: resultado truncado a {} filas", result.row_count());
    }

    match format {
        OutputFormat::Table => print_batches(result.batches())?,
        OutputFormat::Ipc => {
            let bytes = result.to_ipc()?;
            std::io::stdout().lock().write_all(&bytes)?;
        }
        OutputFormat::Json => {
            let stdout = std::io::stdout();
            let mut writer = arrow_json::ArrayWriter::new(stdout.lock());
            for batch in result.batches() {
                writer.write(batch)?;
            }
            writer.finish()?;
            drop(writer);
            writeln!(std::io::stdout())?;
        }
        OutputFormat::Jsonl => {
            let stdout = std::io::stdout();
            let mut writer = arrow_json::LineDelimitedWriter::new(stdout.lock());
            for batch in result.batches() {
                writer.write(batch)?;
            }
            writer.finish()?;
        }
    }

    Ok(())
}

fn default_db_path() -> PathBuf {
    if let Some(base) = std::env::var_os("XDG_DATA_HOME") {
        return PathBuf::from(base).join("carcaj").join("carcaj.db");
    }
    if let Some(home) = std::env::var_os("HOME") {
        return PathBuf::from(home)
            .join(".local")
            .join("share")
            .join("carcaj")
            .join("carcaj.db");
    }

    PathBuf::from("carcaj.db")
}
