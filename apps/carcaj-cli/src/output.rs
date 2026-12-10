//! Renders query results in every output format of the CLI.

use std::error::Error;
use std::io::{self, Write};

use carcaj_core::QueryResult;
use carcaj_core::arrow::util::display::array_value_to_string;
use carcaj_core::arrow::util::pretty::print_batches;
use clap::ValueEnum;

/// How a query result is written to stdout.
#[derive(Debug, Clone, Copy, PartialEq, Eq, ValueEnum)]
pub(crate) enum OutputFormat {
    /// Tabla legible por humanos.
    Table,
    /// Stream Arrow IPC binario por stdout.
    Ipc,
    /// Array JSON de filas.
    Json,
    /// Una fila JSON por línea (JSONL).
    Jsonl,
    /// CSV con cabecera.
    Csv,
    /// TSV con cabecera.
    Tsv,
    /// Tabla Markdown.
    Markdown,
}

/// Renders a result to stdout and warns on stderr when it was truncated.
///
/// # Errors
///
/// Returns the writer or IPC error when the result cannot be encoded.
pub(crate) fn print_result(
    result: &QueryResult,
    format: OutputFormat,
) -> Result<(), Box<dyn Error>> {
    if result.is_truncated() {
        eprintln!("aviso: resultado truncado a {} filas", result.row_count());
    }

    match format {
        OutputFormat::Table => print_batches(result.batches())?,
        OutputFormat::Ipc => {
            let bytes = result.to_ipc()?;
            io::stdout().lock().write_all(&bytes)?;
        }
        OutputFormat::Json => write_json(result)?,
        OutputFormat::Jsonl => write_jsonl(result)?,
        OutputFormat::Csv => write_delimited(result, b',')?,
        OutputFormat::Tsv => write_delimited(result, b'\t')?,
        OutputFormat::Markdown => write_markdown(result)?,
    }

    Ok(())
}

fn write_json(result: &QueryResult) -> Result<(), Box<dyn Error>> {
    let stdout = io::stdout();
    let mut writer = arrow_json::ArrayWriter::new(stdout.lock());
    for batch in result.batches() {
        writer.write(batch)?;
    }
    writer.finish()?;
    drop(writer);
    writeln!(io::stdout())?;

    Ok(())
}

fn write_jsonl(result: &QueryResult) -> Result<(), Box<dyn Error>> {
    let stdout = io::stdout();
    let mut writer = arrow_json::LineDelimitedWriter::new(stdout.lock());
    for batch in result.batches() {
        writer.write(batch)?;
    }
    writer.finish()?;

    Ok(())
}

fn write_delimited(result: &QueryResult, delimiter: u8) -> Result<(), Box<dyn Error>> {
    let stdout = io::stdout();
    let mut writer = arrow_csv::WriterBuilder::new()
        .with_delimiter(delimiter)
        .build(stdout.lock());
    for batch in result.batches() {
        writer.write(batch)?;
    }

    Ok(())
}

fn write_markdown(result: &QueryResult) -> Result<(), Box<dyn Error>> {
    let stdout = io::stdout();
    let mut out = stdout.lock();
    let fields = result.schema().fields();

    if fields.is_empty() {
        return Ok(());
    }

    write!(out, "|")?;
    for field in fields {
        write!(out, " {} |", escape_markdown(field.name()))?;
    }
    writeln!(out)?;
    write!(out, "|")?;
    for _ in fields {
        write!(out, " --- |")?;
    }
    writeln!(out)?;

    for batch in result.batches() {
        for row in 0..batch.num_rows() {
            write!(out, "|")?;
            for column in 0..batch.num_columns() {
                let value = array_value_to_string(batch.column(column), row).unwrap_or_default();
                write!(out, " {} |", escape_markdown(&value))?;
            }
            writeln!(out)?;
        }
    }

    Ok(())
}

fn escape_markdown(value: &str) -> String {
    value.replace('|', "\\|").replace('\n', " ")
}
