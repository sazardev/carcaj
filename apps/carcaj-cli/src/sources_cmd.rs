//! `carcaj sources`: catalog administration, search and schema inspection.

use std::error::Error;

use carcaj_core::{Carcaj, DataSource, SearchQuery, SourceId, SourceKind, TableSchema};
use clap::{Subcommand, ValueEnum};

/// Subcommands of `carcaj sources`.
#[derive(Debug, Subcommand)]
pub(crate) enum SourcesCommand {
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
    /// Busca fuentes por texto.
    Search {
        /// Texto a buscar.
        text: String,
    },
    /// Muestra las tablas y columnas de una fuente (por nombre o id).
    Schema {
        /// Nombre o id de la fuente.
        source: String,
    },
    /// Prueba una ubicación antes de registrarla.
    Test {
        /// Nombre de prueba para la fuente.
        #[arg(long, default_value = "test")]
        name: String,
        /// Familia de la fuente.
        #[arg(long, value_enum)]
        kind: SourceKindArg,
        /// Ruta, URL sin credenciales o etiqueta de conexión.
        #[arg(long)]
        location: String,
    },
}

/// Source family accepted by the CLI.
#[derive(Debug, Clone, Copy, ValueEnum)]
pub(crate) enum SourceKindArg {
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

pub(crate) fn run(core: &Carcaj, command: SourcesCommand) -> Result<(), Box<dyn Error>> {
    match command {
        SourcesCommand::List => list(core),
        SourcesCommand::Add {
            name,
            kind,
            location,
        } => {
            let source = core.catalog().register(name, kind.into(), location)?;
            println!("{}", source.id());
            Ok(())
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
            Ok(())
        }
        SourcesCommand::Search { text } => search(core, &text),
        SourcesCommand::Schema { source } => {
            let source = find_source(core, &source)?;
            let tables = core.query().describe(&source)?;
            print_schema(&tables);
            Ok(())
        }
        SourcesCommand::Test {
            name,
            kind,
            location,
        } => {
            let source = DataSource::new(name, kind.into(), location)?;
            let tables = core.query().describe(&source)?;
            print_schema(&tables);
            Ok(())
        }
    }
}

fn list(core: &Carcaj) -> Result<(), Box<dyn Error>> {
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

    Ok(())
}

fn search(core: &Carcaj, text: &str) -> Result<(), Box<dyn Error>> {
    let query = SearchQuery::new(text)?;
    let hits = core.search().search(&query)?;

    if hits.is_empty() {
        println!("sin coincidencias para «{text}»");
    }
    for hit in hits {
        println!("{}\t{}\t{}", hit.source_id(), hit.title(), hit.snippet());
    }

    Ok(())
}

/// Finds a registered source by id or by case-insensitive name.
pub(crate) fn find_source(core: &Carcaj, needle: &str) -> Result<DataSource, Box<dyn Error>> {
    core.catalog()
        .list()?
        .into_iter()
        .find(|source| {
            source.id().to_string() == needle || source.name().eq_ignore_ascii_case(needle)
        })
        .ok_or_else(|| format!("no existe una fuente «{needle}»").into())
}

/// Prints tables and their columns in a stable, script-friendly shape.
pub(crate) fn print_schema(tables: &[TableSchema]) {
    if tables.is_empty() {
        println!("la fuente no expone tablas");
        return;
    }
    for table in tables {
        println!("{}", table.name());
        for column in table.columns() {
            println!("  {}\t{}", column.name(), column.data_type());
        }
    }
}
