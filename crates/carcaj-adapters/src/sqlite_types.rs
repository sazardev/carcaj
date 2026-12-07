//! SQLite declared types mapped onto `DuckDB` column types.

use duckdb::types::Value;
use rusqlite::types::ValueRef;

/// Column kinds kept from SQLite's declared type affinity.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum ColumnType {
    Bigint,
    Double,
    Boolean,
    Varchar,
    Blob,
}

impl ColumnType {
    pub(crate) fn from_declared(declared: &str) -> Self {
        let upper = declared.to_ascii_uppercase();

        if upper.contains("BOOL") {
            Self::Boolean
        } else if upper.contains("INT") {
            Self::Bigint
        } else if upper.contains("CHAR") || upper.contains("CLOB") || upper.contains("TEXT") {
            Self::Varchar
        } else if upper.contains("BLOB") {
            Self::Blob
        } else if upper.contains("REAL") || upper.contains("FLOA") || upper.contains("DOUB") {
            Self::Double
        } else {
            Self::Varchar
        }
    }

    pub(crate) const fn duck_name(self) -> &'static str {
        match self {
            Self::Bigint => "BIGINT",
            Self::Double => "DOUBLE",
            Self::Boolean => "BOOLEAN",
            Self::Varchar => "VARCHAR",
            Self::Blob => "BLOB",
        }
    }

    /// SQLite stores any value in any column; coerce to the `DuckDB` type,
    /// falling back to `NULL` when the value cannot be represented.
    #[allow(clippy::cast_possible_truncation, clippy::cast_precision_loss)]
    pub(crate) fn coerce(self, value: ValueRef<'_>) -> Value {
        match self {
            Self::Varchar => match value {
                ValueRef::Null => Value::Null,
                ValueRef::Integer(number) => Value::Text(number.to_string()),
                ValueRef::Real(number) => Value::Text(number.to_string()),
                ValueRef::Text(bytes) | ValueRef::Blob(bytes) => {
                    Value::Text(String::from_utf8_lossy(bytes).into_owned())
                }
            },
            Self::Bigint => match value {
                ValueRef::Integer(number) => Value::BigInt(number),
                ValueRef::Real(number) => Value::BigInt(number.round() as i64),
                ValueRef::Text(bytes) => parse(bytes).map_or(Value::Null, Value::BigInt),
                ValueRef::Null | ValueRef::Blob(_) => Value::Null,
            },
            Self::Double => match value {
                ValueRef::Integer(number) => Value::Double(number as f64),
                ValueRef::Real(number) => Value::Double(number),
                ValueRef::Text(bytes) => parse(bytes).map_or(Value::Null, Value::Double),
                ValueRef::Null | ValueRef::Blob(_) => Value::Null,
            },
            Self::Boolean => match value {
                ValueRef::Integer(number) => Value::Boolean(number != 0),
                ValueRef::Real(number) => Value::Boolean(number != 0.0),
                ValueRef::Text(bytes) => {
                    let text = String::from_utf8_lossy(bytes).trim().to_ascii_lowercase();
                    Value::Boolean(matches!(text.as_str(), "1" | "true" | "yes"))
                }
                ValueRef::Null | ValueRef::Blob(_) => Value::Null,
            },
            Self::Blob => match value {
                ValueRef::Null => Value::Null,
                ValueRef::Integer(number) => Value::Blob(number.to_string().into_bytes()),
                ValueRef::Real(number) => Value::Blob(number.to_string().into_bytes()),
                ValueRef::Text(bytes) | ValueRef::Blob(bytes) => Value::Blob(bytes.to_vec()),
            },
        }
    }
}

fn parse<T: std::str::FromStr>(bytes: &[u8]) -> Option<T> {
    String::from_utf8_lossy(bytes).trim().parse().ok()
}
