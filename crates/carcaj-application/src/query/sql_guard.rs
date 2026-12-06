//! Best-effort guard against accidental writes in user SQL.

use carcaj_domain::DomainError;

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

/// Keywords that would write, attach or change engine state.
const WRITE_KEYWORDS: &[&str] = &[
    "ALTER",
    "ATTACH",
    "CALL",
    "CHECKPOINT",
    "COPY",
    "CREATE",
    "DELETE",
    "DETACH",
    "DROP",
    "EXPORT",
    "GRANT",
    "IMPORT",
    "INSERT",
    "INSTALL",
    "LOAD",
    "MERGE",
    "PRAGMA",
    "REVOKE",
    "SET",
    "TRUNCATE",
    "UPDATE",
    "VACUUM",
];

/// Rejects statements that are not read-only.
///
/// This is an accidental-write guard, **not** a security sandbox: it scans
/// keywords outside literals and comments, so `EXPLAIN ANALYZE DELETE` or
/// `WITH … INSERT` are rejected, but `DuckDB` still evaluates expressions and
/// table functions.
///
/// # Errors
///
/// Returns [`DomainError::InvalidRequest`] when the statement starts with a
/// non read-only keyword or contains a writing keyword.
pub(crate) fn validate(sql: &str) -> Result<(), DomainError> {
    let words = sql_words(sql);
    let keyword = words.first().ok_or(DomainError::InvalidRequest {
        reason: "SQL must start with a read-only statement",
    })?;

    if !READ_ONLY_KEYWORDS.contains(&keyword.as_str()) {
        return Err(DomainError::InvalidRequest {
            reason: "only read-only SQL is accepted",
        });
    }

    if words
        .iter()
        .any(|word| WRITE_KEYWORDS.contains(&word.as_str()))
    {
        return Err(DomainError::InvalidRequest {
            reason: "writing statements are not accepted",
        });
    }

    Ok(())
}

/// Returns the alphabetic SQL words, skipping comments and quoted literals.
fn sql_words(sql: &str) -> Vec<String> {
    #[derive(Clone, Copy, PartialEq, Eq)]
    enum Mode {
        Normal,
        SingleQuote,
        DoubleQuote,
        LineComment,
        BlockComment,
    }

    let mut mode = Mode::Normal;
    let mut words = Vec::new();
    let mut current = String::new();
    let mut previous = '\0';

    for character in sql.chars() {
        match mode {
            Mode::Normal => {
                if character == '\'' {
                    mode = Mode::SingleQuote;
                } else if character == '"' {
                    mode = Mode::DoubleQuote;
                } else if character == '-' && previous == '-' {
                    mode = Mode::LineComment;
                } else if character == '*' && previous == '/' {
                    mode = Mode::BlockComment;
                } else if character.is_ascii_alphabetic() {
                    current.push(character.to_ascii_uppercase());
                } else if !current.is_empty() {
                    words.push(std::mem::take(&mut current));
                }
            }
            Mode::SingleQuote => {
                if character == '\'' {
                    mode = Mode::Normal;
                }
            }
            Mode::DoubleQuote => {
                if character == '"' {
                    mode = Mode::Normal;
                }
            }
            Mode::LineComment => {
                if character == '\n' {
                    mode = Mode::Normal;
                }
            }
            Mode::BlockComment => {
                if character == '/' && previous == '*' {
                    mode = Mode::Normal;
                }
            }
        }
        previous = character;
    }

    if !current.is_empty() {
        words.push(current);
    }

    words
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn skips_literals_and_comments() {
        assert_eq!(
            sql_words("SELECT 'DROP' AS a, \"DELETE\" FROM t -- INSERT\nWHERE b = 1"),
            ["SELECT", "AS", "A", "FROM", "T", "WHERE", "B"]
        );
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
            assert!(validate(sql).is_ok(), "{sql}");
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
            assert!(validate(sql).is_err(), "{sql}");
        }
    }

    #[test]
    fn ignores_keywords_inside_literals_and_comments() {
        for sql in [
            "SELECT 'DELETE' AS word, \"INSERT\" FROM t",
            "-- DELETE FROM t\nSELECT 1",
            "/* DROP TABLE t */ SELECT 1",
        ] {
            assert!(validate(sql).is_ok(), "{sql}");
        }
    }
}
