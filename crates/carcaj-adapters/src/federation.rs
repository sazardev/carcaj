//! Federated source adapters.
//!
//! `DuckDB` is the single door to external data. Local sources are exposed as
//! temporary views named after the source, so a catalog entry `ventas` can be
//! queried as `SELECT * FROM ventas` and joined with any other source.
//!
//! | Source | Mechanism | State |
//! | --- | --- | --- |
//! | Local files (Parquet, CSV, JSON, Arrow) | `read_*` functions | done |
//! | SQLite | `rusqlite` + appender | done |
//! | S3-compatible storage | `httpfs` | planned |
//! | PostgreSQL | `postgres_scanner` | planned |
//! | MySQL | `mysql_scanner` | planned |
//! | Iceberg | `iceberg` | planned |
//! | Delta Lake | `delta` | planned |
//!
//! Credentials never live in SQL text or logs: they are resolved from the OS
//! keychain and passed through the engine configuration.

use carcaj_domain::{DataSource, DomainError, SourceRepository};
use duckdb::Connection;
use std::path::Path;

/// One described table: its name and `(column, engine type)` pairs.
pub(crate) type DescribedTable = (String, Vec<(String, String)>);

/// Exposes every local source as a temporary view named after the source.
///
/// Remote locations (S3, databases, lakehouses) are skipped until their
/// connectors land, so one unsupported source never breaks a query.
pub(crate) fn attach_sources(
    connection: &Connection,
    sources: &dyn SourceRepository,
    sql: &str,
) -> Result<(), DomainError> {
    for source in sources.list()? {
        #[cfg(feature = "sqlite")]
        if crate::federation_sqlite::is_sqlite_source(&source) {
            if Path::new(source.location()).exists() {
                crate::federation_sqlite::attach(connection, &source, sql)?;
            }
            continue;
        }
        if !is_local_location(source.location()) {
            continue;
        }
        let statement = format!(
            "CREATE OR REPLACE TEMP VIEW {} AS SELECT * FROM {};",
            quote_identifier(source.name()),
            reader_for(&source),
        );
        if let Err(error) = connection.execute_batch(&statement) {
            // A stale catalog entry must not break unrelated queries; real
            // files with engine errors still surface.
            if !Path::new(source.location()).exists() {
                continue;
            }

            return Err(DomainError::query(format!("duckdb: {error}")));
        }
    }

    Ok(())
}

/// Describes a local file source as one table with its engine column types.
pub(crate) fn describe(
    connection: &Connection,
    source: &DataSource,
) -> Result<Vec<DescribedTable>, DomainError> {
    connection
        .execute_batch(&format!(
            "CREATE OR REPLACE TEMP VIEW __carcaj_describe AS SELECT * FROM {};",
            reader_for(source)
        ))
        .map_err(map_engine)?;
    let described = describe_view(connection);
    let _ = connection.execute_batch("DROP VIEW IF EXISTS __carcaj_describe;");

    Ok(vec![(source.name().to_owned(), described?)])
}

fn describe_view(connection: &Connection) -> Result<Vec<(String, String)>, DomainError> {
    let mut statement = connection
        .prepare("DESCRIBE SELECT * FROM __carcaj_describe")
        .map_err(map_engine)?;
    let mut rows = statement.query([]).map_err(map_engine)?;
    let mut columns = Vec::new();

    while let Some(row) = rows.next().map_err(map_engine)? {
        let name: String = row.get(0).map_err(map_engine)?;
        let data_type: String = row.get(1).map_err(map_engine)?;
        columns.push((name, data_type));
    }

    Ok(columns)
}

// `map_err` passes the error by value; a reference would force closures at
// every call site.
#[allow(clippy::needless_pass_by_value)]
fn map_engine(error: duckdb::Error) -> DomainError {
    DomainError::query(format!("duckdb: {error}"))
}

/// True for plain filesystem paths (remote URIs wait for their connectors).
fn is_local_location(location: &str) -> bool {
    !location.contains("://")
}

/// Table function that auto-detects the file format by extension.
fn reader_for(source: &DataSource) -> String {
    let location = quote_string(source.location());
    let extension = Path::new(source.location())
        .extension()
        .and_then(|value| value.to_str())
        .map(str::to_ascii_lowercase)
        .unwrap_or_default();

    match extension.as_str() {
        "parquet" => format!("read_parquet({location})"),
        "json" | "jsonl" | "ndjson" => format!("read_json_auto({location})"),
        _ => format!("read_csv_auto({location})"),
    }
}

fn quote_identifier(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}

fn quote_string(value: &str) -> String {
    format!("'{}'", value.replace('\'', "''"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use carcaj_domain::{DataSource, SourceId, SourceKind};
    use std::path::Path;

    struct FixedSources(Vec<DataSource>);

    impl SourceRepository for FixedSources {
        fn list(&self) -> Result<Vec<DataSource>, DomainError> {
            Ok(self.0.clone())
        }

        fn find(&self, id: SourceId) -> Result<Option<DataSource>, DomainError> {
            Ok(self.0.iter().find(|source| source.id() == id).cloned())
        }

        fn upsert(&self, _source: DataSource) -> Result<(), DomainError> {
            Ok(())
        }

        fn remove(&self, _id: SourceId) -> Result<bool, DomainError> {
            Ok(false)
        }
    }

    fn source(name: &str, location: &str) -> DataSource {
        DataSource::new(name, SourceKind::LocalFile, location).unwrap()
    }

    fn connection_with(csv: &Path) -> (Connection, FixedSources) {
        let connection = Connection::open_in_memory().unwrap();
        let sources = FixedSources(vec![source("ventas", csv.to_str().unwrap())]);

        (connection, sources)
    }

    #[test]
    fn exposes_local_sources_as_views() {
        let directory = tempfile::tempdir().unwrap();
        let csv = directory.path().join("ventas.csv");
        std::fs::write(&csv, "region,total\nNorte,10\nSur,20\n").unwrap();
        let (connection, sources) = connection_with(&csv);

        attach_sources(&connection, &sources, "SELECT * FROM ventas").unwrap();

        let mut statement = connection.prepare("SELECT sum(total) FROM ventas").unwrap();
        let total: Option<f64> = statement.query_row([], |row| row.get(0)).unwrap();
        assert_eq!(total, Some(30.0));
    }

    #[test]
    fn quotes_awkward_source_names() {
        let directory = tempfile::tempdir().unwrap();
        let csv = directory.path().join("ventas.csv");
        std::fs::write(&csv, "n\n1\n").unwrap();
        let connection = Connection::open_in_memory().unwrap();
        let sources = FixedSources(vec![source("ventas 2026 \"final\"", csv.to_str().unwrap())]);

        attach_sources(&connection, &sources, "SELECT * FROM ventas").unwrap();

        let mut statement = connection
            .prepare("SELECT count(*) FROM \"ventas 2026 \"\"final\"\"\"")
            .unwrap();
        let count: i64 = statement.query_row([], |row| row.get(0)).unwrap();
        assert_eq!(count, 1);
    }

    #[test]
    fn skips_remote_sources() {
        let connection = Connection::open_in_memory().unwrap();
        let sources = FixedSources(vec![source("eventos", "s3://bucket/eventos/")]);

        attach_sources(&connection, &sources, "SELECT * FROM ventas").unwrap();

        assert!(connection.prepare("SELECT * FROM eventos").is_err());
    }

    #[test]
    fn skips_missing_files() {
        let connection = Connection::open_in_memory().unwrap();
        let sources = FixedSources(vec![source("roto", "/no/existe.parquet")]);

        attach_sources(&connection, &sources, "SELECT * FROM ventas").unwrap();

        assert!(connection.prepare("SELECT * FROM roto").is_err());
    }

    #[test]
    fn picks_the_reader_by_extension() {
        assert!(reader_for(&source("a", "/data/a.parquet")).starts_with("read_parquet("));
        assert!(reader_for(&source("a", "/data/a.JSONL")).starts_with("read_json_auto("));
        assert!(reader_for(&source("a", "/data/a.csv")).starts_with("read_csv_auto("));
        assert!(reader_for(&source("a", "/data/a.txt")).starts_with("read_csv_auto("));
    }

    #[test]
    fn escapes_quotes_in_paths() {
        assert_eq!(quote_string("/tmp/it's.csv"), "'/tmp/it''s.csv'");
        assert_eq!(quote_identifier("a\"b"), "\"a\"\"b\"");
    }
}
