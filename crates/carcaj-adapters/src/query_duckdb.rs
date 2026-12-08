//! `DuckDB` query adapter.
//!
//! Owns an embedded `DuckDB` connection, executes SQL and returns Arrow record
//! batches. The connection is guarded by a mutex because it is `Send` but not
//! `Sync`; callers must run this on the core worker pool, never on the UI thread.
//!
//! `duckdb-rs` materializes the Arrow result, so the engine memory is capped by
//! [`MAX_MEMORY`] and we only retain `Query::max_rows()` rows. Streaming would
//! need a schema the crate does not expose before execution.
//!
//! Known upstream limitation: `duckdb-rs` reports a mid-stream fetch error as
//! end-of-stream, so a partial result cannot be distinguished from a complete
//! one once the first batch was produced.

use std::path::Path;
use std::sync::{Arc, Mutex};

use arrow::record_batch::RecordBatch;
use carcaj_application::{ColumnSchema, Query, QueryExecutor, QueryResult, TableSchema};
use carcaj_domain::{DataSource, DomainError, SourceRepository};
use duckdb::{Config, Connection, InterruptHandle};

use crate::federation;

/// Memory ceiling for the embedded engine.
///
/// A foundation default: revisit with benchmarks and make it configurable when
/// the desktop shell owns real settings.
const MAX_MEMORY: &str = "2GB";

/// Executes SQL against an embedded `DuckDB` engine.
pub struct DuckDbQueryExecutor {
    connection: Mutex<Connection>,
    /// Async-safe handle that interrupts the running statement.
    interrupt: Arc<InterruptHandle>,
    /// When present, every local source is exposed as a temporary view
    /// named after the source before each query runs.
    sources: Option<Arc<dyn SourceRepository>>,
}

impl std::fmt::Debug for DuckDbQueryExecutor {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("DuckDbQueryExecutor")
            .finish_non_exhaustive()
    }
}

impl DuckDbQueryExecutor {
    /// Opens an in-memory engine with a hardened configuration.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the engine cannot start.
    pub fn open_in_memory() -> Result<Self, DomainError> {
        let connection =
            Connection::open_in_memory_with_flags(hardened_config()?).map_err(map_duckdb)?;

        Ok(Self::from_connection(connection))
    }

    /// Opens (or creates) an engine backed by `path`.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the engine cannot start.
    pub fn open(path: impl AsRef<Path>) -> Result<Self, DomainError> {
        let connection =
            Connection::open_with_flags(path, hardened_config()?).map_err(map_duckdb)?;

        Ok(Self::from_connection(connection))
    }

    fn from_connection(connection: Connection) -> Self {
        let interrupt = connection.interrupt_handle();

        Self {
            connection: Mutex::new(connection),
            interrupt,
            sources: None,
        }
    }

    /// Exposes the catalog's local sources as SQL views before each query.
    ///
    /// A source registered as `ventas` pointing at `/data/ventas.csv` can be
    /// queried as `SELECT * FROM ventas`, and joined with any other source.
    /// Remote locations (S3, databases, lakehouses) are skipped until their
    /// connectors land.
    #[must_use]
    pub fn with_sources(mut self, sources: Arc<dyn SourceRepository>) -> Self {
        self.sources = Some(sources);
        self
    }
}

impl QueryExecutor for DuckDbQueryExecutor {
    fn execute(&self, query: &Query) -> Result<QueryResult, DomainError> {
        let connection = self
            .connection
            .lock()
            .map_err(|_| DomainError::query("duckdb lock poisoned"))?;
        if let Some(sources) = &self.sources {
            federation::attach_sources(&connection, sources.as_ref(), query.sql())?;
        }
        let mut statement = connection.prepare(&page_sql(query)).map_err(map_duckdb)?;
        let arrow = statement.query_arrow([]).map_err(map_duckdb)?;
        let schema = arrow.get_schema();
        let limited = limit_batches(arrow, query.max_rows());

        Ok(QueryResult::new(schema, limited.batches, limited.truncated))
    }

    fn cancel(&self) -> Result<(), DomainError> {
        self.interrupt.interrupt();

        Ok(())
    }

    fn describe(&self, source: &DataSource) -> Result<Vec<TableSchema>, DomainError> {
        #[cfg(feature = "sqlite")]
        if crate::federation_sqlite::is_sqlite_source(source)
            && Path::new(source.location()).exists()
        {
            return crate::federation_sqlite::describe(source).map(to_schemas);
        }
        let connection = self
            .connection
            .lock()
            .map_err(|_| DomainError::query("duckdb lock poisoned"))?;

        federation::describe(&connection, source).map(to_schemas)
    }
}

fn to_schemas(tables: Vec<federation::DescribedTable>) -> Vec<TableSchema> {
    tables
        .into_iter()
        .map(|(name, columns)| {
            TableSchema::new(
                name,
                columns
                    .into_iter()
                    .map(|(name, data_type)| ColumnSchema::new(name, data_type))
                    .collect(),
            )
        })
        .collect()
}

/// Wraps the query with a pushed-down `LIMIT`/`OFFSET` for pagination.
///
/// One extra row is fetched so truncation stays detectable. Statements that
/// cannot live inside a subquery (`EXPLAIN`, `DESCRIBE`, ...) run untouched.
fn page_sql(query: &Query) -> String {
    let sql = query.sql().trim();
    let sql = sql.trim_end_matches(';').trim_end();
    let head = sql
        .split_whitespace()
        .next()
        .unwrap_or_default()
        .to_ascii_uppercase();
    if matches!(
        head.as_str(),
        "EXPLAIN" | "DESCRIBE" | "DESC" | "SHOW" | "SUMMARIZE"
    ) {
        return sql.to_owned();
    }
    let limit = query.max_rows().saturating_add(1);

    format!(
        "SELECT * FROM ({sql}) AS __carcaj_page LIMIT {limit} OFFSET {}",
        query.offset()
    )
}

fn hardened_config() -> Result<Config, DomainError> {
    Config::default()
        .enable_autoload_extension(false)
        .map_err(map_duckdb)?
        .max_memory(MAX_MEMORY)
        .map_err(map_duckdb)?
        .with("autoinstall_known_extensions", "false")
        .map_err(map_duckdb)
}

#[derive(Debug)]
struct LimitedBatches {
    batches: Vec<RecordBatch>,
    truncated: bool,
}

fn limit_batches(
    batches: impl IntoIterator<Item = RecordBatch>,
    max_rows: usize,
) -> LimitedBatches {
    let mut kept = Vec::new();
    let mut remaining = max_rows;

    for batch in batches {
        let rows = batch.num_rows();

        // Empty batches carry no rows: they must not count as truncation.
        if rows == 0 {
            continue;
        }
        if remaining == 0 {
            return LimitedBatches {
                batches: kept,
                truncated: true,
            };
        }
        if rows > remaining {
            kept.push(batch.slice(0, remaining));
            return LimitedBatches {
                batches: kept,
                truncated: true,
            };
        }

        remaining -= rows;
        kept.push(batch);
    }

    LimitedBatches {
        batches: kept,
        truncated: false,
    }
}

// `map_err` passes the error by value; a reference would force closures at
// every call site.
#[allow(clippy::needless_pass_by_value)]
fn map_duckdb(error: duckdb::Error) -> DomainError {
    DomainError::query(format!("duckdb: {error}"))
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use arrow::array::{Int32Array, Int64Array, StringArray};
    use arrow::datatypes::{DataType, Field, Schema};

    use super::*;

    fn executor() -> DuckDbQueryExecutor {
        DuckDbQueryExecutor::open_in_memory().unwrap()
    }

    #[test]
    fn executes_sql_and_returns_arrow_batches() {
        let query = Query::new("SELECT 42 AS answer, 'carcaj' AS name").unwrap();

        let result = executor().execute(&query).unwrap();

        assert_eq!(result.row_count(), 1);
        assert_eq!(result.batches().len(), 1);
        let batch = &result.batches()[0];
        assert_eq!(batch.num_columns(), 2);
        let answers = batch
            .column(0)
            .as_any()
            .downcast_ref::<Int32Array>()
            .unwrap();
        assert_eq!(answers.value(0), 42);
        let names = batch
            .column(1)
            .as_any()
            .downcast_ref::<StringArray>()
            .unwrap();
        assert_eq!(names.value(0), "carcaj");
    }

    #[test]
    fn streams_large_results() {
        let query = Query::new("SELECT * FROM range(5000)")
            .unwrap()
            .with_max_rows(5000)
            .unwrap();

        let result = executor().execute(&query).unwrap();

        assert_eq!(result.row_count(), 5000);
        assert!(!result.is_truncated());
    }

    #[test]
    fn truncates_to_max_rows() {
        let query = Query::new("SELECT * FROM range(10)")
            .unwrap()
            .with_max_rows(3)
            .unwrap();

        let result = executor().execute(&query).unwrap();

        assert_eq!(result.row_count(), 3);
        assert!(result.is_truncated());
    }

    #[test]
    fn reports_sql_errors() {
        let query = Query::new("SELECT * FROM does_not_exist").unwrap();

        let error = executor().execute(&query).unwrap_err();

        assert!(matches!(error, DomainError::Query { .. }));
    }

    #[test]
    fn pages_with_offset() {
        let query = Query::new("SELECT i FROM range(10) AS t(i) ORDER BY i")
            .unwrap()
            .with_max_rows(3)
            .unwrap()
            .with_offset(5);

        let result = executor().execute(&query).unwrap();

        let batch = &result.batches()[0];
        let values = batch
            .column(0)
            .as_any()
            .downcast_ref::<Int64Array>()
            .unwrap();
        assert_eq!(values.values(), &[5, 6, 7]);
        assert!(result.is_truncated());
    }

    #[test]
    fn last_page_is_not_truncated() {
        let query = Query::new("SELECT i FROM range(10) AS t(i) ORDER BY i")
            .unwrap()
            .with_max_rows(5)
            .unwrap()
            .with_offset(8);

        let result = executor().execute(&query).unwrap();

        assert_eq!(result.row_count(), 2);
        assert!(!result.is_truncated());
    }

    #[test]
    fn explains_a_query() {
        let query = Query::new("EXPLAIN SELECT 1").unwrap();

        let result = executor().execute(&query).unwrap();

        assert!(result.row_count() > 0);
    }

    #[test]
    fn cancels_a_running_query() {
        let executor = Arc::new(executor());
        let running = Arc::clone(&executor);
        let handle = std::thread::spawn(move || {
            let query =
                Query::new("SELECT sum(a.i * b.i) FROM range(200000) a(i), range(200000) b(i)")
                    .unwrap();

            running.execute(&query)
        });
        std::thread::sleep(std::time::Duration::from_millis(150));
        executor.cancel().unwrap();

        assert!(handle.join().unwrap().is_err());
        let query = Query::new("SELECT 1").unwrap();
        assert_eq!(executor.execute(&query).unwrap().row_count(), 1);
    }

    #[test]
    fn describes_a_local_source() {
        let directory = tempfile::tempdir().unwrap();
        let csv = directory.path().join("ventas.csv");
        std::fs::write(&csv, "region,total\nNorte,10\n").unwrap();
        let source = DataSource::new(
            "ventas",
            carcaj_domain::SourceKind::LocalFile,
            csv.to_str().unwrap(),
        )
        .unwrap();

        let tables = executor().describe(&source).unwrap();

        assert_eq!(tables.len(), 1);
        assert_eq!(tables[0].name(), "ventas");
        assert_eq!(tables[0].columns()[0].name(), "region");
        assert_eq!(tables[0].columns()[1].name(), "total");
    }

    fn int_batch(values: &[i32]) -> RecordBatch {
        let schema = Arc::new(Schema::new(vec![Field::new("n", DataType::Int32, false)]));

        RecordBatch::try_new(schema, vec![Arc::new(Int32Array::from(values.to_vec()))]).unwrap()
    }

    fn kept_rows(limited: &LimitedBatches) -> usize {
        limited.batches.iter().map(RecordBatch::num_rows).sum()
    }

    #[test]
    fn exact_row_limit_is_not_truncated() {
        let limited = limit_batches(vec![int_batch(&[1, 2, 3])], 3);

        assert_eq!(kept_rows(&limited), 3);
        assert!(!limited.truncated);
    }

    #[test]
    fn row_limit_above_batch_is_not_truncated() {
        let limited = limit_batches(vec![int_batch(&[1, 2])], 10);

        assert_eq!(kept_rows(&limited), 2);
        assert!(!limited.truncated);
    }

    #[test]
    fn row_limit_below_batch_truncates() {
        let limited = limit_batches(vec![int_batch(&[1, 2, 3])], 2);

        assert_eq!(kept_rows(&limited), 2);
        assert!(limited.truncated);
    }

    #[test]
    fn row_limit_spans_multiple_batches() {
        let limited = limit_batches(
            vec![int_batch(&[1, 2]), int_batch(&[3, 4]), int_batch(&[5])],
            3,
        );

        assert_eq!(kept_rows(&limited), 3);
        assert!(limited.truncated);
    }

    #[test]
    fn empty_batches_do_not_trigger_truncation() {
        let limited = limit_batches(vec![int_batch(&[1, 2]), int_batch(&[])], 2);

        assert_eq!(kept_rows(&limited), 2);
        assert!(!limited.truncated);
    }
}
