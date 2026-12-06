//! Carcaj core facade.
//!
//! This is the **only** crate that shells (desktop UI, CLI, future daemon)
//! should depend on. It owns the composition root: it wires concrete adapters
//! into application services and exposes them as a small API.
//!
//! Nothing here may depend on Tauri, React or any UI crate.
#![cfg_attr(test, allow(clippy::unwrap_used, clippy::expect_used, clippy::panic))]

use std::sync::Arc;

#[cfg(feature = "memory")]
use carcaj_adapters::memory::{InMemorySearchIndex, InMemorySourceRepository};
use carcaj_application::{CatalogService, SearchService};
use carcaj_domain::{SearchIndex, SourceRepository};

/// Facade consumed by every Carcaj shell.
///
/// Construct it with [`Carcaj::new`] to inject adapters, or with
/// [`Carcaj::in_memory`] for tests and smoke checks.
#[derive(Debug, Clone)]
pub struct Carcaj {
    catalog: CatalogService,
    search: SearchService,
}

impl Carcaj {
    /// Semantic version of the core crate.
    pub const VERSION: &str = env!("CARGO_PKG_VERSION");

    /// Compile-time flavor of this build.
    ///
    /// - `minimal`: no engine adapters (`--no-default-features`).
    /// - `memory`: in-memory adapters only (default; tests and CLI).
    /// - `full`: `DuckDB` + Tantivy + SQLite.
    /// - `custom`: any other subset of engines.
    #[must_use]
    pub const fn flavor() -> &'static str {
        if cfg!(all(
            feature = "duckdb",
            feature = "tantivy",
            feature = "sqlite"
        )) {
            "full"
        } else if cfg!(any(
            feature = "duckdb",
            feature = "tantivy",
            feature = "sqlite"
        )) {
            "custom"
        } else if cfg!(feature = "memory") {
            "memory"
        } else {
            "minimal"
        }
    }

    /// Composes a core from its ports.
    #[must_use]
    pub fn new(repository: Arc<dyn SourceRepository>, index: Arc<dyn SearchIndex>) -> Self {
        let catalog = CatalogService::new(repository, Arc::clone(&index));
        let search = SearchService::new(index);

        Self { catalog, search }
    }

    /// Composes a fully in-memory core (tests, CLI smoke check, first UI run).
    #[cfg(feature = "memory")]
    #[must_use]
    pub fn in_memory() -> Self {
        Self::new(
            Arc::new(InMemorySourceRepository::default()),
            Arc::new(InMemorySearchIndex::default()),
        )
    }

    /// Returns the catalog use cases.
    #[must_use]
    pub const fn catalog(&self) -> &CatalogService {
        &self.catalog
    }

    /// Returns the search use cases.
    #[must_use]
    pub const fn search(&self) -> &SearchService {
        &self.search
    }
}
