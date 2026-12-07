//! End-to-end test of a persistent core (SQLite catalog + `DuckDB` engine).
#![cfg(all(feature = "sqlite", feature = "duckdb", feature = "memory"))]
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use carcaj_core::arrow::array::Int64Array;
use carcaj_core::{Carcaj, SearchQuery, SourceKind};

#[test]
fn opens_a_persistent_core() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("carcaj.db");

    let id = {
        let core = Carcaj::open(&path).unwrap();
        let source = core
            .catalog()
            .register("ventas", SourceKind::LocalFile, "/data/ventas.parquet")
            .unwrap();
        let result = core.query().execute_sql("SELECT 1 AS n").unwrap();

        assert_eq!(result.row_count(), 1);
        source.id()
    };

    let core = Carcaj::open(&path).unwrap();
    let sources = core.catalog().list().unwrap();

    assert_eq!(sources.len(), 1);
    assert_eq!(sources[0].id(), id);

    let hits = core
        .search()
        .search(&SearchQuery::new("ventas").unwrap())
        .unwrap();

    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].source_id(), id);
}

#[test]
fn queries_registered_local_sources_by_name() {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("carcaj.db");
    let csv = directory.path().join("ventas.csv");
    std::fs::write(&csv, "region,total\nNorte,10\nSur,20\n").unwrap();
    let core = Carcaj::open(&path).unwrap();

    core.catalog()
        .register("ventas", SourceKind::LocalFile, csv.to_str().unwrap())
        .unwrap();

    let result = core
        .query()
        .execute_sql("SELECT count(*) AS n, sum(total) AS total FROM ventas")
        .unwrap();

    assert_eq!(result.row_count(), 1);
    let batch = &result.batches()[0];
    let counts = batch
        .column(0)
        .as_any()
        .downcast_ref::<Int64Array>()
        .unwrap();
    assert_eq!(counts.value(0), 2);
}
