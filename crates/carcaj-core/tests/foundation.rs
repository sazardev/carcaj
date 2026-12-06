//! End-to-end wiring test of the core facade.
#![cfg(feature = "memory")]
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use carcaj_core::Carcaj;
use carcaj_domain::{SearchQuery, SourceKind};

#[test]
fn registers_searches_and_removes_a_source() {
    let core = Carcaj::in_memory();

    let source = core
        .catalog()
        .register("ventas", SourceKind::LocalFile, "/data/ventas.parquet")
        .unwrap();

    assert_eq!(core.catalog().list().unwrap(), vec![source.clone()]);

    let hits = core
        .search()
        .search(&SearchQuery::new("ventas").unwrap())
        .unwrap();
    assert_eq!(hits.len(), 1);
    assert_eq!(hits[0].source_id(), source.id());

    assert!(core.catalog().remove(source.id()).unwrap());
    assert_eq!(
        core.catalog().list().unwrap(),
        Vec::<carcaj_domain::DataSource>::new()
    );
    assert_eq!(
        core.search()
            .search(&SearchQuery::new("ventas").unwrap())
            .unwrap(),
        Vec::<carcaj_domain::SearchHit>::new()
    );
}
