//! Catalog use cases: register, list and remove data sources.

use std::fmt;
use std::sync::Arc;

use carcaj_domain::{DataSource, DomainError, SearchIndex, SourceId, SourceKind, SourceRepository};

/// Orchestrates the source catalog and keeps the search index in sync.
///
/// The service depends only on ports. The concrete SQLite, Tantivy or in-memory
/// adapters are injected by `carcaj-core`.
#[derive(Clone)]
pub struct CatalogService {
    repository: Arc<dyn SourceRepository>,
    index: Arc<dyn SearchIndex>,
}

impl fmt::Debug for CatalogService {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("CatalogService")
            .finish_non_exhaustive()
    }
}

impl CatalogService {
    /// Builds the service from its two ports.
    #[must_use]
    pub fn new(repository: Arc<dyn SourceRepository>, index: Arc<dyn SearchIndex>) -> Self {
        Self { repository, index }
    }

    /// Lists every registered source.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Repository`] when the catalog fails.
    pub fn list(&self) -> Result<Vec<DataSource>, DomainError> {
        self.repository.list()
    }

    /// Registers a source and indexes it for search.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidSource`] when the definition is invalid, or
    /// a repository/search error when an adapter fails.
    pub fn register(
        &self,
        name: impl Into<String>,
        kind: SourceKind,
        location: impl Into<String>,
    ) -> Result<DataSource, DomainError> {
        let source = DataSource::new(name, kind, location)?;
        self.repository.upsert(source.clone())?;
        self.index.index(&source)?;
        Ok(source)
    }

    /// Removes a source and its search document.
    ///
    /// Returns whether the source existed.
    ///
    /// # Errors
    ///
    /// Returns a repository/search error when an adapter fails. If the catalog
    /// succeeds and the index fails, the index can be rebuilt from the catalog.
    pub fn remove(&self, id: SourceId) -> Result<bool, DomainError> {
        let removed = self.repository.remove(id)?;
        if removed {
            self.index.remove(id)?;
        }
        Ok(removed)
    }
}
