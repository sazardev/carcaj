//! Shared contract for every [`SourceRepository`] adapter.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use carcaj_adapters::memory::InMemorySourceRepository;
use carcaj_domain::{DataSource, SourceKind, SourceRepository};

fn assert_contract(repository: &dyn SourceRepository) {
    let ventas = DataSource::new("Ventas", SourceKind::LocalFile, "/data/ventas.parquet").unwrap();
    let clientes = DataSource::new(
        "clientes",
        SourceKind::RelationalDatabase,
        "postgres://localhost/clientes",
    )
    .unwrap();

    repository.upsert(ventas.clone()).unwrap();
    repository.upsert(clientes.clone()).unwrap();
    repository.upsert(ventas.clone()).unwrap();

    let listed = repository.list().unwrap();
    assert_eq!(
        listed,
        vec![clientes.clone(), ventas.clone()],
        "list must be ordered by case-insensitive name"
    );
    assert_eq!(repository.find(ventas.id()).unwrap(), Some(ventas.clone()));

    assert!(repository.remove(ventas.id()).unwrap());
    assert!(!repository.remove(ventas.id()).unwrap());
    assert_eq!(repository.find(ventas.id()).unwrap(), None);
}

#[test]
fn memory_satisfies_the_contract() {
    assert_contract(&InMemorySourceRepository::default());
}

#[cfg(feature = "sqlite")]
#[test]
fn sqlite_satisfies_the_contract() {
    let repository =
        carcaj_adapters::catalog_sqlite::SqliteSourceRepository::open_in_memory().unwrap();

    assert_contract(&repository);
}
