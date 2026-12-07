//! SQLite source connector.
//!
//! A source pointing at a SQLite file is exposed in `DuckDB` as one schema per
//! source (`crm.clientes`, `crm.pedidos`, ...). Tables are materialized lazily:
//! only when the SQL text mentions the source name, and only up to
//! [`MAX_ROWS_PER_TABLE`] rows (larger tables are skipped rather than silently
//! truncated).
//!
//! `DuckDB` cannot scan SQLite without the `sqlite_scanner` extension, so rows
//! are copied through `rusqlite` + the `DuckDB` appender. That is fast enough
//! for exploration-sized databases and keeps everything in-process.

use crate::sqlite_types::ColumnType;
use carcaj_domain::{DataSource, DomainError};
use duckdb::{Connection, ToSql};
use rusqlite::{Connection as SqliteConnection, OpenFlags};

/// Per-table materialization cap (rows).
pub(crate) const MAX_ROWS_PER_TABLE: i64 = 1_000_000;

/// True when the location looks like a SQLite database file.
pub(crate) fn is_sqlite_source(source: &DataSource) -> bool {
    let lower = source.location().to_ascii_lowercase();

    [".db", ".sqlite", ".sqlite3"]
        .iter()
        .any(|extension| lower.ends_with(extension))
}

/// Copies every table of the SQLite source into a `DuckDB` schema named after
/// the source, when the query references it.
pub(crate) fn attach(duck: &Connection, source: &DataSource, sql: &str) -> Result<(), DomainError> {
    if !references(sql, source.name()) {
        return Ok(());
    }
    let sqlite = open_sqlite(source)?;
    let schema = quote(source.name());
    duck.execute_batch(&format!("CREATE SCHEMA IF NOT EXISTS {schema};"))
        .map_err(map_duckdb)?;

    for table in table_names(&sqlite)? {
        copy_table(duck, &sqlite, source.name(), &table)?;
    }

    Ok(())
}

/// Describes every table of a SQLite source as `source.table`.
pub(crate) fn describe(
    source: &DataSource,
) -> Result<Vec<crate::federation::DescribedTable>, DomainError> {
    let sqlite = open_sqlite(source)?;
    let mut described = Vec::new();

    for table in table_names(&sqlite)? {
        let columns = columns(&sqlite, &table)?
            .into_iter()
            .map(|(name, kind)| (name, kind.duck_name().to_owned()))
            .collect();
        described.push((format!("{}.{}", source.name(), table), columns));
    }

    Ok(described)
}

fn open_sqlite(source: &DataSource) -> Result<SqliteConnection, DomainError> {
    SqliteConnection::open_with_flags(
        source.location(),
        OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
    )
    .map_err(map_sqlite)
}

fn table_names(sqlite: &SqliteConnection) -> Result<Vec<String>, DomainError> {
    let mut statement = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
        .map_err(map_sqlite)?;

    statement
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(map_sqlite)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(map_sqlite)
}

fn references(sql: &str, name: &str) -> bool {
    sql.to_ascii_lowercase()
        .contains(&name.to_ascii_lowercase())
}

fn copy_table(
    duck: &Connection,
    sqlite: &SqliteConnection,
    schema: &str,
    table: &str,
) -> Result<(), DomainError> {
    let count: i64 = sqlite
        .query_row(
            &format!("SELECT count(*) FROM {}", quote(table)),
            [],
            |row| row.get(0),
        )
        .map_err(map_sqlite)?;
    if count > MAX_ROWS_PER_TABLE {
        return Ok(());
    }

    let columns = columns(sqlite, table)?;
    let definition = columns
        .iter()
        .map(|(name, kind)| format!("{} {}", quote(name), kind.duck_name()))
        .collect::<Vec<_>>()
        .join(", ");
    duck.execute_batch(&format!(
        "CREATE OR REPLACE TABLE {}.{} ({});",
        quote(schema),
        quote(table),
        definition
    ))
    .map_err(map_duckdb)?;

    let mut statement = sqlite
        .prepare(&format!("SELECT * FROM {}", quote(table)))
        .map_err(map_sqlite)?;
    let mut rows = statement.query([]).map_err(map_sqlite)?;
    {
        let mut appender = duck.appender_to_db(table, schema).map_err(map_duckdb)?;
        while let Some(row) = rows.next().map_err(map_sqlite)? {
            let values = columns
                .iter()
                .enumerate()
                .map(|(index, (_, kind))| {
                    let value = row.get_ref(index).map_err(map_sqlite)?;

                    Ok(kind.coerce(value))
                })
                .collect::<Result<Vec<_>, DomainError>>()?;
            let params: Vec<&dyn ToSql> = values.iter().map(|value| value as &dyn ToSql).collect();
            appender.append_row(params.as_slice()).map_err(map_duckdb)?;
        }
        appender.flush().map_err(map_duckdb)?;
    }

    Ok(())
}

fn columns(
    sqlite: &SqliteConnection,
    table: &str,
) -> Result<Vec<(String, ColumnType)>, DomainError> {
    let mut statement = sqlite
        .prepare(&format!("PRAGMA table_info({})", quote(table)))
        .map_err(map_sqlite)?;
    let mut rows = statement.query([]).map_err(map_sqlite)?;
    let mut columns = Vec::new();

    while let Some(row) = rows.next().map_err(map_sqlite)? {
        let name: String = row.get(1).map_err(map_sqlite)?;
        let declared: String = row.get(2).map_err(map_sqlite)?;
        columns.push((name, ColumnType::from_declared(&declared)));
    }

    Ok(columns)
}

fn quote(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}

// `map_err` passes the error by value; a reference would force closures at
// every call site.
#[allow(clippy::needless_pass_by_value)]
fn map_sqlite(error: rusqlite::Error) -> DomainError {
    DomainError::query(format!("sqlite: {error}"))
}

#[allow(clippy::needless_pass_by_value)]
fn map_duckdb(error: duckdb::Error) -> DomainError {
    DomainError::query(format!("duckdb: {error}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use carcaj_domain::SourceKind;
    use rusqlite::params;

    fn source(name: &str, location: &str) -> DataSource {
        DataSource::new(name, SourceKind::RelationalDatabase, location).unwrap()
    }

    fn database(directory: &std::path::Path) -> std::path::PathBuf {
        let path = directory.join("crm.db");
        let sqlite = SqliteConnection::open(&path).unwrap();
        sqlite
            .execute_batch(
                "CREATE TABLE clientes (id INTEGER, nombre TEXT, score REAL);
                 CREATE TABLE pedidos (id INTEGER, cliente_id INTEGER, total REAL);",
            )
            .unwrap();
        sqlite
            .execute(
                "INSERT INTO clientes VALUES (1, 'Ana', 9.5), (2, 'Luis', 7.0)",
                [],
            )
            .unwrap();
        sqlite
            .execute("INSERT INTO pedidos VALUES (1, 1, 20.0), (2, 1, 5.5)", [])
            .unwrap();
        sqlite
            .execute("INSERT INTO clientes VALUES (3, 'Sin score', NULL)", [])
            .unwrap();
        sqlite
            .execute(
                "CREATE TABLE mixta (valor INTEGER, texto TEXT, flag BOOLEAN)",
                [],
            )
            .unwrap();
        sqlite
            .execute(
                "INSERT INTO mixta VALUES (1, 42, 1), ('no-numero', 'hola', 0)",
                params![],
            )
            .unwrap();
        path
    }

    #[test]
    fn attaches_tables_as_a_schema_when_referenced() {
        let directory = tempfile::tempdir().unwrap();
        let path = database(directory.path());
        let duck = Connection::open_in_memory().unwrap();
        let crm = source("crm", path.to_str().unwrap());

        attach(&duck, &crm, "SELECT * FROM crm.clientes").unwrap();

        let mut statement = duck.prepare("SELECT count(*) FROM crm.clientes").unwrap();
        let count: i64 = statement.query_row([], |row| row.get(0)).unwrap();
        assert_eq!(count, 3);
        let mut statement = duck.prepare("SELECT count(*) FROM crm.pedidos").unwrap();
        let count: i64 = statement.query_row([], |row| row.get(0)).unwrap();
        assert_eq!(count, 2);
    }

    #[test]
    fn skips_sources_not_referenced() {
        let directory = tempfile::tempdir().unwrap();
        let path = database(directory.path());
        let duck = Connection::open_in_memory().unwrap();
        let crm = source("crm", path.to_str().unwrap());

        attach(&duck, &crm, "SELECT 1").unwrap();

        assert!(duck.prepare("SELECT * FROM crm.clientes").is_err());
    }

    #[test]
    fn coerces_mixed_sqlite_values() {
        let directory = tempfile::tempdir().unwrap();
        let path = database(directory.path());
        let duck = Connection::open_in_memory().unwrap();
        let crm = source("crm", path.to_str().unwrap());

        attach(&duck, &crm, "SELECT * FROM crm.mixta").unwrap();

        let mut statement = duck
            .prepare("SELECT valor, texto, flag FROM crm.mixta ORDER BY texto")
            .unwrap();
        let (valor, texto, flag): (Option<i64>, String, Option<bool>) = statement
            .query_row([], |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)))
            .unwrap();
        assert_eq!(valor, Some(1));
        assert_eq!(texto, "42");
        assert_eq!(flag, Some(true));
    }

    #[test]
    fn describes_tables_with_types() {
        let directory = tempfile::tempdir().unwrap();
        let path = database(directory.path());
        let crm = source("crm", path.to_str().unwrap());

        let tables = describe(&crm).unwrap();

        let clientes = tables
            .iter()
            .find(|(name, _)| name == "crm.clientes")
            .unwrap();
        let names = clientes
            .1
            .iter()
            .map(|(name, _)| name.as_str())
            .collect::<Vec<_>>();
        assert_eq!(names, ["id", "nombre", "score"]);
        assert_eq!(clientes.1[2].1, "DOUBLE");
    }

    #[test]
    fn detects_sqlite_locations() {
        assert!(is_sqlite_source(&source("a", "/data/a.db")));
        assert!(is_sqlite_source(&source("a", "/data/a.SQLITE")));
        assert!(is_sqlite_source(&source("a", "/data/a.sqlite3")));
        assert!(!is_sqlite_source(&source("a", "/data/a.csv")));
    }

    #[test]
    fn maps_declared_types() {
        assert_eq!(ColumnType::from_declared("INTEGER"), ColumnType::Bigint);
        assert_eq!(ColumnType::from_declared("TEXT"), ColumnType::Varchar);
        assert_eq!(ColumnType::from_declared("REAL"), ColumnType::Double);
        assert_eq!(ColumnType::from_declared("BOOLEAN"), ColumnType::Boolean);
        assert_eq!(ColumnType::from_declared("BLOB"), ColumnType::Blob);
        assert_eq!(ColumnType::from_declared(""), ColumnType::Varchar);
    }
}
