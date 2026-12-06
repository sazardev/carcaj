//! SQLite catalog adapter.
//!
//! Persists source metadata in SQLite. Secrets never live here: only a
//! non-secret locator and, eventually, references to the OS keychain.
//!
//! The connection is guarded by a mutex because SQLite connections are `Send`
//! but not `Sync`. Migrations are applied transactionally using
//! `PRAGMA user_version`.

use std::path::Path;
use std::sync::{Mutex, MutexGuard};
use std::time::Duration;

use carcaj_domain::{DataSource, DomainError, SourceId, SourceKind, SourceRepository};
use rusqlite::{Connection, OptionalExtension, Row, params};

/// Migrations applied in order. Never edit an existing entry: append a new one.
const MIGRATIONS: &[&str] = &[
    // v1: source catalog.
    "CREATE TABLE sources (
         id TEXT PRIMARY KEY NOT NULL,
         name TEXT NOT NULL,
         kind TEXT NOT NULL,
         location TEXT NOT NULL,
         created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
         updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
     ) STRICT;
     CREATE INDEX sources_name_idx ON sources (name COLLATE NOCASE);",
];

/// SQLite-backed [`SourceRepository`].
pub struct SqliteSourceRepository {
    connection: Mutex<Connection>,
}

impl std::fmt::Debug for SqliteSourceRepository {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("SqliteSourceRepository")
            .finish_non_exhaustive()
    }
}

impl SqliteSourceRepository {
    /// Opens (or creates) the catalog at `path` and applies pending migrations.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Repository`] when the file cannot be opened or
    /// migrated.
    pub fn open(path: impl AsRef<Path>) -> Result<Self, DomainError> {
        let path = path.as_ref();
        let connection = Connection::open(path).map_err(map_sqlite)?;

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;

            let metadata = std::fs::metadata(path)
                .map_err(|error| DomainError::repository(format!("catalog metadata: {error}")))?;
            let mut permissions = metadata.permissions();
            permissions.set_mode(0o600);
            std::fs::set_permissions(path, permissions).map_err(|error| {
                DomainError::repository(format!("catalog permissions: {error}"))
            })?;
        }

        Self::from_connection(connection, true)
    }

    /// Opens a private in-memory catalog (tests).
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Repository`] when migration fails.
    pub fn open_in_memory() -> Result<Self, DomainError> {
        let connection = Connection::open_in_memory().map_err(map_sqlite)?;
        Self::from_connection(connection, false)
    }

    fn from_connection(mut connection: Connection, wal: bool) -> Result<Self, DomainError> {
        connection
            .busy_timeout(Duration::from_secs(5))
            .map_err(map_sqlite)?;
        if wal {
            connection
                .pragma_update(None, "journal_mode", "WAL")
                .map_err(map_sqlite)?;
        }
        connection
            .pragma_update(None, "foreign_keys", true)
            .map_err(map_sqlite)?;
        migrate(&mut connection)?;

        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

    fn lock(&self) -> Result<MutexGuard<'_, Connection>, DomainError> {
        self.connection
            .lock()
            .map_err(|_| DomainError::repository("catalog lock poisoned"))
    }

    fn with_connection<T>(
        &self,
        operation: impl FnOnce(&Connection) -> Result<T, DomainError>,
    ) -> Result<T, DomainError> {
        let connection = self.lock()?;
        operation(&connection)
    }
}

impl SourceRepository for SqliteSourceRepository {
    fn list(&self) -> Result<Vec<DataSource>, DomainError> {
        self.with_connection(|connection| {
            let mut statement = connection
                .prepare(
                    "SELECT id, name, kind, location FROM sources ORDER BY name COLLATE NOCASE, id",
                )
                .map_err(map_sqlite)?;
            let rows = statement.query_map([], read_source).map_err(map_sqlite)?;
            let mut sources = Vec::new();

            for row in rows {
                sources.push(decode_source(row.map_err(map_sqlite)?)?);
            }

            Ok(sources)
        })
    }

    fn find(&self, id: SourceId) -> Result<Option<DataSource>, DomainError> {
        self.with_connection(|connection| {
            connection
                .query_row(
                    "SELECT id, name, kind, location FROM sources WHERE id = ?1",
                    [id.to_string()],
                    read_source,
                )
                .optional()
                .map_err(map_sqlite)?
                .map(decode_source)
                .transpose()
        })
    }

    fn upsert(&self, source: DataSource) -> Result<(), DomainError> {
        self.with_connection(|connection| {
            connection
                .execute(
                    "INSERT INTO sources (id, name, kind, location) VALUES (?1, ?2, ?3, ?4)
                     ON CONFLICT(id) DO UPDATE SET
                         name = excluded.name,
                         kind = excluded.kind,
                         location = excluded.location,
                         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')",
                    params![
                        source.id().to_string(),
                        source.name(),
                        source.kind().as_str(),
                        source.location()
                    ],
                )
                .map(|_| ())
                .map_err(map_sqlite)
        })
    }

    fn remove(&self, id: SourceId) -> Result<bool, DomainError> {
        self.with_connection(|connection| {
            connection
                .execute("DELETE FROM sources WHERE id = ?1", [id.to_string()])
                .map(|rows| rows > 0)
                .map_err(map_sqlite)
        })
    }
}

fn migrate(connection: &mut Connection) -> Result<(), DomainError> {
    let version: i64 = connection
        .pragma_query_value(None, "user_version", |row| row.get(0))
        .map_err(map_sqlite)?;
    let version = usize::try_from(version)
        .map_err(|_| DomainError::repository("invalid SQLite schema version"))?;
    let known = MIGRATIONS.len();

    if version > known {
        return Err(DomainError::repository(format!(
            "catalog schema v{version} is newer than this build (v{known})"
        )));
    }

    for (index, migration) in MIGRATIONS.iter().enumerate().skip(version) {
        let next = i64::try_from(index + 1)
            .map_err(|_| DomainError::repository("SQLite migration index overflow"))?;
        let transaction = connection.transaction().map_err(map_sqlite)?;

        transaction.execute_batch(migration).map_err(map_sqlite)?;
        transaction
            .pragma_update(None, "user_version", next)
            .map_err(map_sqlite)?;
        transaction.commit().map_err(map_sqlite)?;
    }

    Ok(())
}

type SourceParts = (String, String, String, String);

fn read_source(row: &Row<'_>) -> rusqlite::Result<SourceParts> {
    Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?))
}

fn decode_source((id, name, kind, location): SourceParts) -> Result<DataSource, DomainError> {
    let id = id.parse::<SourceId>().map_err(|error| {
        DomainError::repository(format!("invalid source id in catalog: {error}"))
    })?;
    let kind = SourceKind::try_from(kind.as_str())
        .map_err(|error| DomainError::repository(error.to_string()))?;

    DataSource::with_id(id, name, kind, location)
        .map_err(|error| DomainError::repository(error.to_string()))
}

// `map_err` passes the error by value; a reference would force closures at
// every call site.
#[allow(clippy::needless_pass_by_value)]
fn map_sqlite(error: rusqlite::Error) -> DomainError {
    DomainError::repository(format!("sqlite: {error}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn persists_sources_across_connections() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("catalog.db");
        let source =
            DataSource::new("ventas", SourceKind::LocalFile, "/data/ventas.parquet").unwrap();

        {
            let repository = SqliteSourceRepository::open(&path).unwrap();
            repository.upsert(source.clone()).unwrap();
            repository.upsert(source.clone()).unwrap();
        }

        let repository = SqliteSourceRepository::open(&path).unwrap();
        assert_eq!(repository.list().unwrap(), vec![source.clone()]);
        assert_eq!(repository.find(source.id()).unwrap(), Some(source.clone()));
        assert!(repository.remove(source.id()).unwrap());
        assert!(!repository.remove(source.id()).unwrap());
        assert_eq!(repository.find(source.id()).unwrap(), None);
    }

    #[test]
    fn works_in_memory() {
        let repository = SqliteSourceRepository::open_in_memory().unwrap();
        let source = DataSource::new(
            "clientes",
            SourceKind::RelationalDatabase,
            "postgres://localhost/clientes",
        )
        .unwrap();

        repository.upsert(source.clone()).unwrap();

        assert_eq!(repository.list().unwrap(), vec![source]);
    }
}
