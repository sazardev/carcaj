//! Query execution port, result value object and use case.

use std::fmt;
use std::sync::Arc;

use arrow::datatypes::{Schema, SchemaRef};
use arrow::ipc::writer::StreamWriter;
use arrow::record_batch::RecordBatch;
use carcaj_domain::DomainError;

/// A validated SQL request.
///
/// The constructor rejects statements that do not start with a read-only
/// keyword. This is an accidental-write guard, **not** a security sandbox:
/// `DuckDB` still evaluates expressions and table functions.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Query {
    sql: String,
    max_rows: usize,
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

        let keyword = first_keyword(&sql).ok_or(DomainError::InvalidRequest {
            reason: "SQL must start with a read-only statement",
        })?;

        if !READ_ONLY_KEYWORDS.contains(&keyword.as_str()) {
            return Err(DomainError::InvalidRequest {
                reason: "only read-only SQL is accepted",
            });
        }

        Ok(Self {
            sql,
            max_rows: Self::DEFAULT_MAX_ROWS,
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
}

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
        metadata.insert("carcaj.contract_version".to_owned(), "1".to_owned());
        metadata.insert("carcaj.row_count".to_owned(), self.row_count().to_string());
        metadata.insert("carcaj.truncated".to_owned(), self.truncated.to_string());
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

/// Keywords accepted at the start of a read-only statement.
const READ_ONLY_KEYWORDS: &[&str] = &[
    "DESCRIBE",
    "EXPLAIN",
    "FROM",
    "PIVOT",
    "SELECT",
    "SHOW",
    "SUMMARIZE",
    "TABLE",
    "VALUES",
    "WITH",
];

/// Returns the first SQL keyword, skipping leading line and block comments.
fn first_keyword(sql: &str) -> Option<String> {
    let mut rest = sql.trim_start();

    loop {
        if let Some(comment) = rest.strip_prefix("--") {
            rest = comment
                .split_once('\n')
                .map_or("", |(_, tail)| tail)
                .trim_start();
        } else if let Some(comment) = rest.strip_prefix("/*") {
            rest = comment
                .split_once("*/")
                .map_or("", |(_, tail)| tail)
                .trim_start();
        } else {
            break;
        }
    }

    let keyword: String = rest.chars().take_while(char::is_ascii_alphabetic).collect();

    (!keyword.is_empty()).then(|| keyword.to_ascii_uppercase())
}

/// Port for executing read-only SQL over the configured sources.
pub trait QueryExecutor: Send + Sync {
    /// Executes a validated query.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the engine fails.
    fn execute(&self, query: &Query) -> Result<QueryResult, DomainError>;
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
        ] {
            assert!(Query::new(sql).is_err(), "{sql}");
        }
    }

    #[test]
    fn rejects_out_of_range_limits() {
        let query = Query::new("SELECT 1").unwrap();

        assert!(query.clone().with_max_rows(0).is_err());
        assert!(query.with_max_rows(Query::MAX_ROWS_LIMIT + 1).is_err());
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
