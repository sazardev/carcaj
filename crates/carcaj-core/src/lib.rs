//! Carcaj core facade.
//!
//! This is the **only** crate that shells (desktop UI, CLI, future daemon)
//! should depend on. It owns the composition root: it wires concrete adapters
//! into application services and exposes them as a small API.
//!
//! Nothing here may depend on Tauri, React or any UI crate.
#![cfg_attr(test, allow(clippy::unwrap_used, clippy::expect_used, clippy::panic))]

use std::sync::Arc;

#[cfg(feature = "media")]
use carcaj_adapters::media_sysinfo::SysinfoVolumeProvider;
#[cfg(feature = "memory")]
use carcaj_adapters::memory::{
    InMemorySearchIndex, InMemorySourceRepository, UnavailableQueryExecutor,
};

pub use arrow;
pub use carcaj_application::{
    AiService, CatalogService, ColumnSchema, LanguageModel, MediaService, Query, QueryExecutor,
    QueryResult, QueryService, SearchService, TableSchema,
};
pub use carcaj_domain::{
    DataSource, DomainError, SearchHit, SearchIndex, SearchQuery, SourceId, SourceKind,
    SourceRepository, Volume, VolumeId, VolumeKind, VolumeProvider,
};

/// Facade consumed by every Carcaj shell.
///
/// Construct it with [`Carcaj::new`] to inject adapters, `Carcaj::in_memory`
/// for tests and smoke checks, or `Carcaj::open` for a persistent catalog plus
/// a `DuckDB` query engine.
#[derive(Debug, Clone)]
pub struct Carcaj {
    catalog: CatalogService,
    search: SearchService,
    query: QueryService,
    media: Option<MediaService>,
}

impl Carcaj {
    /// Semantic version of the core crate.
    pub const VERSION: &str = env!("CARGO_PKG_VERSION");

    /// Compile-time flavor of this build.
    ///
    /// Describes the **data engines**, not auxiliary adapters such as `media`:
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
    pub fn new(
        repository: Arc<dyn SourceRepository>,
        index: Arc<dyn SearchIndex>,
        executor: Arc<dyn QueryExecutor>,
    ) -> Self {
        let catalog = CatalogService::new(repository, Arc::clone(&index));
        let search = SearchService::new(index);
        let query = QueryService::new(executor);
        #[cfg(feature = "media")]
        let media = Some(MediaService::new(Arc::new(SysinfoVolumeProvider)));
        #[cfg(not(feature = "media"))]
        let media = None;

        Self {
            catalog,
            search,
            query,
            media,
        }
    }

    /// Composes a fully in-memory core.
    ///
    /// The query executor is unavailable in this flavor: it reports the
    /// limitation instead of pretending to run SQL.
    #[cfg(feature = "memory")]
    #[must_use]
    pub fn in_memory() -> Self {
        Self::new(
            Arc::new(InMemorySourceRepository::default()),
            Arc::new(InMemorySearchIndex::default()),
            Arc::new(UnavailableQueryExecutor),
        )
    }

    /// Opens a persistent core: SQLite catalog + embedded `DuckDB` engine.
    ///
    /// The catalog is replayed into the search index at startup. The search
    /// index is in-memory until the Tantivy adapter lands, which is why the
    /// `memory` feature is required for now. The `DuckDB` engine is stateless
    /// (in-memory) in this first cut: it reads external files but persists no
    /// tables of its own.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError`] when the catalog or the engine cannot start.
    #[cfg(all(feature = "sqlite", feature = "duckdb", feature = "memory"))]
    pub fn open(path: impl AsRef<std::path::Path>) -> Result<Self, DomainError> {
        use carcaj_adapters::catalog_sqlite::SqliteSourceRepository;
        use carcaj_adapters::query_duckdb::DuckDbQueryExecutor;

        let repository = Arc::new(SqliteSourceRepository::open(path)?);
        let index = Arc::new(InMemorySearchIndex::default());

        for source in repository.list()? {
            index.index(&source)?;
        }

        let executor = Arc::new(
            DuckDbQueryExecutor::open_in_memory()?
                .with_sources(Arc::clone(&repository) as Arc<dyn SourceRepository>),
        );

        Ok(Self::new(repository, index, executor))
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

    /// Returns the query use cases.
    #[must_use]
    pub const fn query(&self) -> &QueryService {
        &self.query
    }

    /// Returns volume discovery when the `media` feature is enabled.
    #[must_use]
    pub fn media(&self) -> Option<&MediaService> {
        self.media.as_ref()
    }
}

/// Builds the local AI service backed by Ollama.
///
/// The endpoint and model come from `CARCAJ_OLLAMA_URL` and `CARCAJ_MODEL`
/// (or the `model` argument), defaulting to localhost and `qwen2.5:0.5b`.
///
/// # Errors
///
/// Returns [`DomainError`] when the HTTP client cannot be built.
#[cfg(feature = "ai")]
pub fn local_ai(model: Option<&str>) -> Result<AiService, DomainError> {
    use carcaj_adapters::ai_ollama::OllamaLanguageModel;

    Ok(AiService::new(Arc::new(OllamaLanguageModel::from_env(
        model,
    )?)))
}
