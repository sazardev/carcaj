//! Headless Carcaj shell.
//!
//! Proves that the core runs without Tauri or React: persistent catalog,
//! `DuckDB` queries and Arrow IPC output.

use std::error::Error;
use std::path::PathBuf;
use std::process::ExitCode;

use carcaj_core::Carcaj;
use clap::{Parser, Subcommand};

mod mcp;
mod mcp_tools;
mod output;
mod query_cmd;
mod shell;
mod sources_cmd;
mod volumes_cmd;
mod workspace_cmd;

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
        command: sources_cmd::SourcesCommand,
    },
    /// Ejecuta una consulta SQL (con guarda contra escrituras accidentales).
    Query(query_cmd::QueryArgs),
    /// Abre un shell interactivo de SQL.
    Shell(shell::ShellArgs),
    /// Lista los volúmenes montados (discos, USB, shares).
    Volumes,
    /// Guarda, abre o ejecuta un workspace `.carcaj`.
    Workspace {
        #[command(subcommand)]
        command: workspace_cmd::WorkspaceCommand,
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
        Command::Sources { command } => sources_cmd::run(&core, command),
        Command::Query(args) => query_cmd::run(&core, args),
        Command::Shell(args) => shell::run(&core, &args),
        Command::Volumes => volumes_cmd::run(&core),
        Command::Workspace { command } => workspace_cmd::run(&core, command),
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

fn doctor(core: &Carcaj, db: &std::path::Path) -> Result<(), Box<dyn Error>> {
    let sources = core.catalog().list()?;
    println!("carcaj {}", Carcaj::VERSION);
    println!("architecture: clean / ports and adapters");
    println!("flavor: {}", Carcaj::flavor());
    println!("catalog: {}", db.display());
    println!("sources: {}", sources.len());
    println!("core: ok");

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
