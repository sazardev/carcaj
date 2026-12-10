//! Query execution port, result value object and use case.

use std::fmt;
use std::sync::Arc;

use arrow::datatypes::{Schema, SchemaRef};
use arrow::ipc::writer::StreamWriter;
use arrow::record_batch::RecordBatch;
use carcaj_domain::{DataSource, DomainError};

use crate::schema::TableSchema;

mod sql_guard;

/// A validated SQL request.
///
/// The constructor rejects statements that do not start with a read-only
/// keyword. This is an accidental-write guard, **not** a security sandbox:
/// `DuckDB` still evaluates expressions and table functions.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Query {
    sql: String,
    max_rows: usize,
    offset: usize,
}

impl Query {
    /// Rows returned when the caller does not set a limit.
    pub const DEFAULT_MAX_ROWS: usize = 10_000;

    /// Hard cap accepted by [`Query::with_max_rows`].
    pub const MAX_ROWS_LIMIT: usize = 1_000_000;

    /// Validates a SQL statement.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidRequest`] when the SQL is blank or does
    /// not start with a read-only keyword.
    pub fn new(sql: impl Into<String>) -> Result<Self, DomainError> {
        let sql = sql.into().trim().to_owned();
        if sql.is_empty() {
            return Err(DomainError::InvalidRequest {
                reason: "SQL must not be blank",
            });
        }

        sql_guard::validate(&sql)?;

        Ok(Self {
            sql,
            max_rows: Self::DEFAULT_MAX_ROWS,
            offset: 0,
        })
    }

    /// Sets the maximum number of rows the executor may materialize.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidRequest`] when `max_rows` is zero or above
    /// [`Query::MAX_ROWS_LIMIT`].
    pub fn with_max_rows(mut self, max_rows: usize) -> Result<Self, DomainError> {
        if max_rows == 0 || max_rows > Self::MAX_ROWS_LIMIT {
            return Err(DomainError::InvalidRequest {
                reason: "max_rows must be between 1 and MAX_ROWS_LIMIT",
            });
        }

        self.max_rows = max_rows;
        Ok(self)
    }

    /// Skips the first `offset` rows (server-side pagination).
    #[must_use]
    pub const fn with_offset(mut self, offset: usize) -> Self {
        self.offset = offset;
        self
    }

    /// Returns the SQL text.
    #[must_use]
    pub fn sql(&self) -> &str {
        &self.sql
    }

    /// Returns the row limit.
    #[must_use]
    pub const fn max_rows(&self) -> usize {
        self.max_rows
    }

    /// Returns the number of rows skipped.
    #[must_use]
    pub const fn offset(&self) -> usize {
        self.offset
    }
}

/// Schema metadata keys of the Arrow IPC contract with the UI.
pub const METADATA_CONTRACT_VERSION: &str = "carcaj.contract_version";
/// Metadata key holding the number of rows in the result.
pub const METADATA_ROW_COUNT: &str = "carcaj.row_count";
/// Metadata key marking whether the result was truncated by the row limit.
pub const METADATA_TRUNCATED: &str = "carcaj.truncated";

/// Current version of the Arrow IPC contract.
pub const CONTRACT_VERSION: &str = "1";

/// Columnar result of a query.
///
/// The schema is kept separately so an empty result can still be encoded as
/// Arrow IPC.
#[derive(Debug, Clone)]
pub struct QueryResult {
    schema: SchemaRef,
    batches: Vec<RecordBatch>,
    truncated: bool,
}

impl QueryResult {
    /// Builds a result from Arrow batches.
    #[must_use]
    pub fn new(schema: SchemaRef, batches: Vec<RecordBatch>, truncated: bool) -> Self {
        Self {
            schema,
            batches,
            truncated,
        }
    }

    /// Returns the schema (valid even when there are no rows).
    #[must_use]
    pub fn schema(&self) -> &Schema {
        self.schema.as_ref()
    }

    /// Returns the Arrow batches.
    #[must_use]
    pub fn batches(&self) -> &[RecordBatch] {
        &self.batches
    }

    /// Returns the total number of rows.
    #[must_use]
    pub fn row_count(&self) -> usize {
        self.batches.iter().map(RecordBatch::num_rows).sum()
    }

    /// Returns whether the executor cut the result at the row limit.
    #[must_use]
    pub const fn is_truncated(&self) -> bool {
        self.truncated
    }

    /// Encodes the result as an Arrow IPC stream.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when Arrow cannot encode the batches.
    pub fn to_ipc(&self) -> Result<Vec<u8>, DomainError> {
        let mut buffer = Vec::new();
        let mut metadata = self.schema.metadata().clone();
        metadata.insert(
            METADATA_CONTRACT_VERSION.to_owned(),
            CONTRACT_VERSION.to_owned(),
        );
        metadata.insert(METADATA_ROW_COUNT.to_owned(), self.row_count().to_string());
        metadata.insert(METADATA_TRUNCATED.to_owned(), self.truncated.to_string());
        let schema = self.schema.as_ref().clone().with_metadata(metadata);
        {
            let mut writer = StreamWriter::try_new(&mut buffer, &schema)
                .map_err(|error| DomainError::query(format!("arrow ipc: {error}")))?;
            for batch in &self.batches {
                writer
                    .write(batch)
                    .map_err(|error| DomainError::query(format!("arrow ipc: {error}")))?;
            }
            writer
                .finish()
                .map_err(|error| DomainError::query(format!("arrow ipc: {error}")))?;
        }

        Ok(buffer)
    }
}

/// Port for executing read-only SQL over the configured sources.
pub trait QueryExecutor: Send + Sync {
    /// Executes a validated query.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the engine fails.
    fn execute(&self, query: &Query) -> Result<QueryResult, DomainError>;

    /// Interrupts the query currently running, when the engine supports it.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the engine cannot be interrupted.
    fn cancel(&self) -> Result<(), DomainError> {
        Err(DomainError::query("cancellation is not supported"))
    }

    /// Describes the tables a source exposes, when the engine supports it.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the source cannot be described.
    fn describe(&self, source: &DataSource) -> Result<Vec<TableSchema>, DomainError> {
        let _ = source;

        Err(DomainError::query("schema discovery is not supported"))
    }
}

/// Application service that exposes query execution to the shells.
#[derive(Clone)]
pub struct QueryService {
    executor: Arc<dyn QueryExecutor>,
}

impl fmt::Debug for QueryService {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("QueryService")
            .finish_non_exhaustive()
    }
}

impl QueryService {
    /// Builds the service from the query port.
    #[must_use]
    pub fn new(executor: Arc<dyn QueryExecutor>) -> Self {
        Self { executor }
    }

    /// Executes a validated query.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the engine fails.
    pub fn execute(&self, query: &Query) -> Result<QueryResult, DomainError> {
        self.executor.execute(query)
    }

    /// Interrupts the query currently running, when the engine supports it.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the engine cannot be interrupted.
    pub fn cancel(&self) -> Result<(), DomainError> {
        self.executor.cancel()
    }

    /// Describes the tables a source exposes.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the source cannot be described.
    pub fn describe(&self, source: &DataSource) -> Result<Vec<TableSchema>, DomainError> {
        self.executor.describe(source)
    }

    /// Validates and executes a SQL string.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidRequest`] for invalid SQL requests or
    /// [`DomainError::Query`] when the engine fails.
    pub fn execute_sql(&self, sql: impl Into<String>) -> Result<QueryResult, DomainError> {
        let query = Query::new(sql)?;
        self.execute(&query)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use arrow::array::Int32Array;
    use arrow::datatypes::{DataType, Field, Schema};
    use arrow::ipc::reader::StreamReader;

    use super::*;

    #[test]
    fn rejects_blank_sql() {
        assert!(Query::new("   ").is_err());
    }

    #[test]
    fn accepts_read_only_statements() {
        for sql in [
            "SELECT 1",
            "  with x as (select 1) select * from x",
            "-- comment\nSELECT 1",
            "/* block */ EXPLAIN SELECT 1",
            "DESCRIBE SELECT 1",
        ] {
            assert!(Query::new(sql).is_ok(), "{sql}");
        }
    }

    #[test]
    fn rejects_writing_statements() {
        for sql in [
            "DELETE FROM x",
            "INSERT INTO x VALUES (1)",
            "CREATE TABLE x (a INT)",
            "ATTACH 'x.db'",
            "COPY (SELECT 1) TO 'x.csv'",
            "INSTALL httpfs",
            "SET threads = 1",
            "PRAGMA version",
            "CALL foo()",
            "EXPLAIN ANALYZE DELETE FROM x",
            "WITH x AS (SELECT 1) DELETE FROM ventas",
            "WITH x AS (SELECT 1) INSERT INTO ventas SELECT * FROM x",
        ] {
            assert!(Query::new(sql).is_err(), "{sql}");
        }
    }

    #[test]
    fn ignores_keywords_inside_literals_and_comments() {
        for sql in [
            "SELECT 'DELETE' AS word, \"INSERT\" FROM t",
            "-- DELETE FROM t\nSELECT 1",
            "/* DROP TABLE t */ SELECT 1",
        ] {
            assert!(Query::new(sql).is_ok(), "{sql}");
        }
    }

    #[test]
    fn rejects_out_of_range_limits() {
        let query = Query::new("SELECT 1").unwrap();
        assert!(query.clone().with_max_rows(0).is_err());
        assert!(query.with_max_rows(Query::MAX_ROWS_LIMIT + 1).is_err());
    }

    #[test]
    fn carries_a_row_offset() {
        let query = Query::new("SELECT 1").unwrap();
        assert_eq!(query.offset(), 0);
        assert_eq!(query.with_offset(25).offset(), 25);
    }

    #[test]
    fn encodes_an_empty_result_with_its_schema() {
        let schema = Arc::new(Schema::new(vec![Field::new("n", DataType::Int32, false)]));
        let result = QueryResult::new(schema, Vec::new(), false);
        let ipc = result.to_ipc().unwrap();
        let reader = StreamReader::try_new(ipc.as_slice(), None).unwrap();

        assert_eq!(reader.schema().fields().len(), 1);
        assert_eq!(result.row_count(), 0);
    }

    #[test]
    fn ipc_round_trip_preserves_rows() {
        let schema = Arc::new(Schema::new(vec![Field::new("n", DataType::Int32, false)]));
        let batch = RecordBatch::try_new(
            Arc::clone(&schema),
            vec![Arc::new(Int32Array::from(vec![1, 2, 3]))],
        )
        .unwrap();
        let result = QueryResult::new(schema, vec![batch], false);

        let ipc = result.to_ipc().unwrap();
        let reader = StreamReader::try_new(ipc.as_slice(), None).unwrap();
        let batches: Vec<RecordBatch> = reader.collect::<Result<_, _>>().unwrap();

        assert_eq!(result.row_count(), 3);
        assert_eq!(batches.len(), 1);
        assert_eq!(batches[0].num_rows(), 3);
    }

    #[test]
    fn ipc_metadata_carries_the_contract() {
        let schema = Arc::new(Schema::new(vec![Field::new("n", DataType::Int32, false)]));
        let result = QueryResult::new(schema, Vec::new(), true);

        let ipc = result.to_ipc().unwrap();
        let reader = StreamReader::try_new(ipc.as_slice(), None).unwrap();
        let metadata = reader.schema().metadata().clone();

        assert_eq!(
            metadata.get("carcaj.contract_version").map(String::as_str),
            Some("1")
        );
        assert_eq!(
            metadata.get("carcaj.truncated").map(String::as_str),
            Some("true")
        );
    }
}
