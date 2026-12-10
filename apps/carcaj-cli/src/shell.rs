//! `carcaj shell`: an interactive SQL prompt with meta-commands.

use std::error::Error;
use std::io::{self, BufRead, Write};

use carcaj_core::{Carcaj, Query};
use clap::{Args, ValueEnum};

use crate::output::OutputFormat;
use crate::query_cmd::run_sql;
use crate::sources_cmd::{self, SourcesCommand};
use crate::volumes_cmd;

/// Arguments of `carcaj shell`.
#[derive(Debug, Args)]
pub(crate) struct ShellArgs {
    /// Formato de salida inicial.
    #[arg(long, value_enum, default_value = "table")]
    format: OutputFormat,
    /// Límite de filas por consulta.
    #[arg(long, value_name = "N")]
    max_rows: Option<usize>,
}

/// What a meta-command asks the prompt loop to do next.
enum Meta {
    Continue,
    Quit,
    Error(String),
}

pub(crate) fn run(core: &Carcaj, args: &ShellArgs) -> Result<(), Box<dyn Error>> {
    let mut format = args.format;
    let mut max_rows = args.max_rows;
    let stdin = io::stdin();
    let mut input = stdin.lock();
    let mut buffer = String::new();

    println!(
        "carcaj {} · \\help para comandos · \\q para salir",
        Carcaj::VERSION
    );

    loop {
        let prompt = if buffer.trim().is_empty() {
            "carcaj> "
        } else {
            "   ...> "
        };
        print!("{prompt}");
        io::stdout().flush()?;

        let mut line = String::new();
        if input.read_line(&mut line)? == 0 {
            break;
        }
        let trimmed = line.trim();

        if buffer.trim().is_empty() && trimmed.starts_with('\\') {
            match meta_command(core, trimmed, &mut format, &mut max_rows) {
                Meta::Continue => continue,
                Meta::Quit => break,
                Meta::Error(message) => eprintln!("carcaj: {message}"),
            }
            continue;
        }

        buffer.push_str(&line);
        if !trimmed.ends_with(';') {
            continue;
        }

        let sql = buffer.trim().trim_end_matches(';').to_owned();
        buffer.clear();
        if sql.trim().is_empty() {
            continue;
        }
        if let Err(error) = run_sql(core, &sql, format, max_rows, 0, false) {
            eprintln!("carcaj: {error}");
        }
    }

    Ok(())
}

fn meta_command(
    core: &Carcaj,
    line: &str,
    format: &mut OutputFormat,
    max_rows: &mut Option<usize>,
) -> Meta {
    let mut parts = line.split_whitespace();
    let Some(command) = parts.next() else {
        return Meta::Continue;
    };
    let argument = parts.next();

    match command {
        "\\q" | "\\quit" | "\\exit" => Meta::Quit,
        "\\help" | "\\?" => {
            print_help();
            Meta::Continue
        }
        "\\sources" => match sources_cmd::run(core, SourcesCommand::List) {
            Ok(()) => Meta::Continue,
            Err(error) => Meta::Error(error.to_string()),
        },
        "\\schema" => schema(core, argument),
        "\\volumes" => match volumes_cmd::run(core) {
            Ok(()) => Meta::Continue,
            Err(error) => Meta::Error(error.to_string()),
        },
        "\\format" => {
            let Some(value) = argument else {
                return Meta::Error(format!("uso: \\format {}", format_names()));
            };
            match OutputFormat::from_str(value, true) {
                Ok(chosen) => {
                    *format = chosen;
                    Meta::Continue
                }
                Err(_) => Meta::Error(format!(
                    "formato desconocido: {value} · usa {}",
                    format_names()
                )),
            }
        }
        "\\maxrows" => {
            let Some(value) = argument else {
                return Meta::Error("uso: \\maxrows <n|off>".to_owned());
            };
            if value.eq_ignore_ascii_case("off") {
                *max_rows = None;
                return Meta::Continue;
            }
            match value.parse::<usize>() {
                Ok(rows) if rows > 0 && rows <= Query::MAX_ROWS_LIMIT => {
                    *max_rows = Some(rows);
                    Meta::Continue
                }
                _ => Meta::Error(format!(
                    "máximo inválido: {value} (1..={})",
                    Query::MAX_ROWS_LIMIT
                )),
            }
        }
        other => Meta::Error(format!("comando desconocido: {other} · \\help")),
    }
}

fn schema(core: &Carcaj, argument: Option<&str>) -> Meta {
    let Some(name) = argument else {
        return Meta::Error("uso: \\schema <fuente>".to_owned());
    };
    let source = match sources_cmd::find_source(core, name) {
        Ok(source) => source,
        Err(error) => return Meta::Error(error.to_string()),
    };
    match core.query().describe(&source) {
        Ok(tables) => {
            sources_cmd::print_schema(&tables);
            Meta::Continue
        }
        Err(error) => Meta::Error(error.to_string()),
    }
}

fn format_names() -> String {
    OutputFormat::value_variants()
        .iter()
        .filter_map(ValueEnum::to_possible_value)
        .map(|value| value.get_name().to_owned())
        .collect::<Vec<_>>()
        .join("|")
}

fn print_help() {
    println!("\\q                     salir");
    println!("\\sources               lista las fuentes");
    println!("\\schema <fuente>       tablas y columnas");
    println!("\\volumes               volúmenes montados");
    println!("\\format <formato>      {}", format_names());
    println!("\\maxrows <n|off>       límite de filas por consulta");
    println!("\\help                  esta ayuda");
}
