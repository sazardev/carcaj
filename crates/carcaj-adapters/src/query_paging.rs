//! Row limits and `LIMIT`/`OFFSET` pushdown for query results.

use arrow::record_batch::RecordBatch;
use carcaj_application::Query;

pub(crate) fn page_sql(query: &Query) -> String {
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

#[derive(Debug)]
pub(crate) struct LimitedBatches {
    pub(crate) batches: Vec<RecordBatch>,
    pub(crate) truncated: bool,
}

pub(crate) fn limit_batches(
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

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use arrow::array::Int32Array;
    use arrow::datatypes::{DataType, Field, Schema};
    use arrow::record_batch::RecordBatch;

    use super::*;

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
