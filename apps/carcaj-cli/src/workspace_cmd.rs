//! `carcaj workspace`: reproducible `.carcaj` files shared with the desktop app.

use std::collections::HashSet;
use std::error::Error;
use std::path::{Path, PathBuf};

use carcaj_core::{Carcaj, SourceKind};
use clap::{Args, Subcommand};
use serde_json::{Value, json};

use crate::output::OutputFormat;
use crate::query_cmd::run_sql;

/// Workspace format version understood by the desktop app.
pub(crate) const WORKSPACE_VERSION: u64 = 1;
const MAX_SOURCES: usize = 200;
const SECONDS_PER_DAY: u64 = 86_400;

/// Subcommands of `carcaj workspace`.
#[derive(Debug, Subcommand)]
pub(crate) enum WorkspaceCommand {
    /// Guarda las fuentes actuales y un SQL en un archivo `.carcaj`.
    Save(SaveArgs),
    /// Registra las fuentes del workspace e imprime su SQL.
    Open {
        /// Archivo `.carcaj` a abrir.
        file: PathBuf,
    },
    /// Registra las fuentes del workspace y ejecuta su SQL.
    Run(RunArgs),
}

/// Arguments of `carcaj workspace save`.
#[derive(Debug, Args)]
pub(crate) struct SaveArgs {
    /// Archivo `.carcaj` a escribir.
    file: PathBuf,
    /// Consulta que acompaña a las fuentes.
    #[arg(long, default_value = "")]
    sql: String,
}

/// Arguments of `carcaj workspace run`.
#[derive(Debug, Args)]
pub(crate) struct RunArgs {
    /// Archivo `.carcaj` a ejecutar.
    file: PathBuf,
    /// Formato de salida.
    #[arg(long, value_enum, default_value = "table")]
    format: OutputFormat,
    /// Máximo de filas devueltas.
    #[arg(long, value_name = "N")]
    max_rows: Option<usize>,
    /// Filas a saltar antes de devolver resultados.
    #[arg(long, value_name = "N", default_value_t = 0)]
    offset: usize,
}

/// A validated workspace file.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Workspace {
    sql: String,
    sources: Vec<WorkspaceSource>,
}

/// One source stored in a workspace (never contains secrets).
#[derive(Debug, Clone, PartialEq, Eq)]
struct WorkspaceSource {
    name: String,
    kind: String,
    location: String,
}

pub(crate) fn run(core: &Carcaj, command: WorkspaceCommand) -> Result<(), Box<dyn Error>> {
    match command {
        WorkspaceCommand::Save(args) => save(core, &args),
        WorkspaceCommand::Open { file } => {
            let workspace = open(core, &file)?;
            if !workspace.sql.is_empty() {
                println!("{}", workspace.sql);
            }
            Ok(())
        }
        WorkspaceCommand::Run(args) => {
            let workspace = open(core, &args.file)?;
            if workspace.sql.trim().is_empty() {
                return Err("el workspace no contiene SQL".into());
            }
            run_sql(
                core,
                &workspace.sql,
                args.format,
                args.max_rows,
                args.offset,
                false,
            )
        }
    }
}

fn save(core: &Carcaj, args: &SaveArgs) -> Result<(), Box<dyn Error>> {
    let mut seen = HashSet::new();
    let mut entries = Vec::new();

    for source in core.catalog().list()? {
        if !seen.insert((source.name().to_owned(), source.location().to_owned())) {
            continue;
        }
        entries.push(json!({
            "name": source.name(),
            "kind": source.kind().as_str(),
            "location": source.location(),
        }));
        if entries.len() >= MAX_SOURCES {
            break;
        }
    }

    let document = json!({
        "version": WORKSPACE_VERSION,
        "savedAt": iso_now(),
        "sql": args.sql,
        "sources": entries,
    });
    std::fs::write(&args.file, serde_json::to_string_pretty(&document)?)?;
    eprintln!(
        "workspace guardado en {} · {} fuentes",
        args.file.display(),
        entries.len()
    );

    Ok(())
}

fn open(core: &Carcaj, path: &Path) -> Result<Workspace, Box<dyn Error>> {
    let workspace = read_workspace(path)?;
    let added = apply_sources(core, &workspace.sources)?;
    eprintln!(
        "{} fuentes en el workspace · {added} nuevas",
        workspace.sources.len()
    );

    Ok(workspace)
}

fn read_workspace(path: &Path) -> Result<Workspace, Box<dyn Error>> {
    let text = std::fs::read_to_string(path)?;
    let value: Value = serde_json::from_str(&text)?;

    parse_workspace(&value)
        .ok_or_else(|| format!("{} no es un workspace de Carcaj válido", path.display()).into())
}

fn parse_workspace(value: &Value) -> Option<Workspace> {
    if value.get("version")?.as_u64()? != WORKSPACE_VERSION {
        return None;
    }
    let sql = value
        .get("sql")
        .and_then(Value::as_str)
        .unwrap_or_default()
        .to_owned();
    let sources = value
        .get("sources")
        .and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(parse_source)
                .take(MAX_SOURCES)
                .collect()
        })
        .unwrap_or_default();

    Some(Workspace { sql, sources })
}

fn parse_source(value: &Value) -> Option<WorkspaceSource> {
    let name = value.get("name")?.as_str()?.trim();
    let kind = value.get("kind")?.as_str()?.trim();
    let location = value.get("location")?.as_str()?.trim();

    if name.is_empty() || kind.is_empty() || location.is_empty() {
        return None;
    }

    Some(WorkspaceSource {
        name: name.to_owned(),
        kind: kind.to_owned(),
        location: location.to_owned(),
    })
}

/// Registers every workspace source that is not in the catalog yet.
fn apply_sources(core: &Carcaj, sources: &[WorkspaceSource]) -> Result<usize, Box<dyn Error>> {
    let mut known: HashSet<(String, String)> = core
        .catalog()
        .list()?
        .into_iter()
        .map(|source| (source.name().to_owned(), source.location().to_owned()))
        .collect();
    let mut added = 0;

    for source in sources {
        if !known.insert((source.name.clone(), source.location.clone())) {
            continue;
        }
        let kind = SourceKind::try_from(source.kind.as_str())
            .map_err(|error| format!("tipo de fuente «{}» desconocido: {error}", source.kind))?;
        core.catalog()
            .register(source.name.as_str(), kind, source.location.as_str())?;
        added += 1;
    }

    Ok(added)
}

fn iso_now() -> String {
    let seconds = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_secs());

    iso_from_epoch(seconds)
}

/// Formats Unix seconds as an ISO-8601 UTC timestamp.
fn iso_from_epoch(seconds: u64) -> String {
    let days = i64::try_from(seconds / SECONDS_PER_DAY).unwrap_or(i64::MAX);
    let rest = seconds % SECONDS_PER_DAY;
    let (year, month, day) = civil_from_days(days);

    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}Z",
        rest / 3_600,
        rest % 3_600 / 60,
        rest % 60
    )
}

/// Howard Hinnant's days-to-civil-date algorithm for the proleptic Gregorian
/// calendar. Only used for days since 1970, so the era is always positive.
fn civil_from_days(days: i64) -> (i64, i64, i64) {
    let shifted = days + 719_468;
    let era = shifted / 146_097;
    let day_of_era = shifted - era * 146_097;
    let year_of_era =
        (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let year = year_of_era + era * 400;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let month_index = (5 * day_of_year + 2) / 153;
    let day = day_of_year - (153 * month_index + 2) / 5 + 1;
    let month = if month_index < 10 {
        month_index + 3
    } else {
        month_index - 9
    };

    (if month <= 2 { year + 1 } else { year }, month, day)
}

#[cfg(test)]
mod tests {
    use super::{Workspace, WorkspaceSource, iso_from_epoch, parse_workspace};
    use serde_json::json;

    #[test]
    fn parses_a_valid_workspace() {
        let parsed = parse_workspace(&json!({
            "version": 1,
            "savedAt": "2026-01-01T00:00:00Z",
            "sql": "SELECT 1",
            "sources": [
                { "name": " ventas ", "kind": "local-file", "location": "/data/ventas.csv" },
                { "name": "", "kind": "local-file", "location": "/data/broken.csv" },
                { "name": "crm", "kind": "relational-database", "location": "sqlite:///crm.db" }
            ]
        }));

        assert_eq!(
            parsed,
            Some(Workspace {
                sql: "SELECT 1".to_owned(),
                sources: vec![
                    WorkspaceSource {
                        name: "ventas".to_owned(),
                        kind: "local-file".to_owned(),
                        location: "/data/ventas.csv".to_owned(),
                    },
                    WorkspaceSource {
                        name: "crm".to_owned(),
                        kind: "relational-database".to_owned(),
                        location: "sqlite:///crm.db".to_owned(),
                    },
                ],
            })
        );
    }

    #[test]
    fn rejects_unknown_versions() {
        assert_eq!(parse_workspace(&json!({ "version": 2 })), None);
        assert_eq!(parse_workspace(&json!({ "sql": "SELECT 1" })), None);
    }

    #[test]
    fn formats_epoch_as_iso_utc() {
        assert_eq!(iso_from_epoch(0), "1970-01-01T00:00:00Z");
        assert_eq!(iso_from_epoch(1_700_000_000), "2023-11-14T22:13:20Z");
        assert_eq!(iso_from_epoch(951_782_400), "2000-02-29T00:00:00Z");
    }
}
