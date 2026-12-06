//! Search use case: query the full-text index through its port.

use std::fmt;
use std::sync::Arc;

use carcaj_domain::{DomainError, SearchHit, SearchIndex, SearchQuery};

/// Exposes full-text search to the shells without leaking the engine.
#[derive(Clone)]
pub struct SearchService {
    index: Arc<dyn SearchIndex>,
}

impl fmt::Debug for SearchService {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("SearchService")
            .finish_non_exhaustive()
    }
}

impl SearchService {
    /// Builds the service from the search port.
    #[must_use]
    pub fn new(index: Arc<dyn SearchIndex>) -> Self {
        Self { index }
    }

    /// Executes a validated search query.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Search`] when the index fails.
    pub fn search(&self, query: &SearchQuery) -> Result<Vec<SearchHit>, DomainError> {
        self.index.search(query)
    }
}
