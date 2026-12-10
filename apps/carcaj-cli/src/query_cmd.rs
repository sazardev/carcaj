//! `carcaj query`: SQL from an argument or a file, in any output format.

use std::error::Error;
use std::io::Read;
use std::path::Path;
use std::path::PathBuf;

use carcaj_core::{Carcaj, Query};
use clap::Args;

use crate::output::{OutputFormat, print_result};

/// Arguments of `carcaj query`.
#[derive(Debug, Args)]
pub(crate) struct QueryArgs {
    /// SQL a ejecutar (omítelo si usas --file).
    #[arg(value_name = "SQL", conflicts_with = "file")]
    sql: Option<String>,
    /// Lee el SQL de un archivo (`-` para stdin).
    #[arg(long, value_name = "PATH")]
    file: Option<PathBuf>,
    /// Formato de salida.
    #[arg(long, value_enum, default_value = "table")]
    format: OutputFormat,
    /// Máximo de filas devueltas.
    #[arg(long, value_name = "N")]
    max_rows: Option<usize>,
    /// Filas a saltar antes de devolver resultados.
    #[arg(long, value_name = "N", default_value_t = 0)]
    offset: usize,
    /// Muestra el plan de ejecución en vez del resultado.
    #[arg(long)]
    explain: bool,
}

pub(crate) fn run(core: &Carcaj, args: QueryArgs) -> Result<(), Box<dyn Error>> {
    let sql = read_sql(args.sql, args.file.as_deref())?;

    run_sql(
        core,
        &sql,
        args.format,
        args.max_rows,
        args.offset,
        args.explain,
    )
}

/// Resolves the SQL text from the positional argument or a file.
fn read_sql(sql: Option<String>, file: Option<&Path>) -> Result<String, Box<dyn Error>> {
    match (sql, file) {
        (Some(sql), _) => Ok(sql),
        (None, Some(path)) if path == Path::new("-") => {
            let mut text = String::new();
            std::io::stdin().read_to_string(&mut text)?;
            Ok(text)
        }
        (None, Some(path)) => Ok(std::fs::read_to_string(path)?),
        (None, None) => Err("falta el SQL: pásalo como argumento o con --file".into()),
    }
}

/// Runs one SQL statement and renders it. Shared with the shell and workspaces.
pub(crate) fn run_sql(
    core: &Carcaj,
    sql: &str,
    format: OutputFormat,
    max_rows: Option<usize>,
    offset: usize,
    explain: bool,
) -> Result<(), Box<dyn Error>> {
    let sql = if explain {
        format!("EXPLAIN {sql}")
    } else {
        sql.to_owned()
    };
    let mut query = Query::new(sql)?;
    if let Some(max_rows) = max_rows {
        query = query.with_max_rows(max_rows)?;
    }
    query = query.with_offset(offset);

    let result = core.query().execute(&query)?;

    print_result(&result, format)
}
