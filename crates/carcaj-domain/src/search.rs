//! Full-text search request, result and port.

use crate::error::DomainError;
use crate::source::{DataSource, SourceId};

/// A validated full-text search request.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SearchQuery {
    text: String,
    limit: usize,
}

impl SearchQuery {
    /// Default number of results.
    pub const DEFAULT_LIMIT: usize = 50;

    /// Maximum accepted number of results.
    pub const MAX_LIMIT: usize = 500;

    /// Builds a query with the default limit.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidRequest`] when the text is blank.
    pub fn new(text: impl Into<String>) -> Result<Self, DomainError> {
        Self::with_limit(text, Self::DEFAULT_LIMIT)
    }

    /// Builds a query with an explicit limit.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidRequest`] when the text is blank or the
    /// limit is zero or above [`SearchQuery::MAX_LIMIT`].
    pub fn with_limit(text: impl Into<String>, limit: usize) -> Result<Self, DomainError> {
        let text = text.into().trim().to_owned();

        if text.is_empty() {
            return Err(DomainError::InvalidRequest {
                reason: "search text must not be blank",
            });
        }
        if limit == 0 || limit > Self::MAX_LIMIT {
            return Err(DomainError::InvalidRequest {
                reason: "search limit must be between 1 and MAX_LIMIT",
            });
        }

        Ok(Self { text, limit })
    }

    /// Returns the normalized search text.
    #[must_use]
    pub fn text(&self) -> &str {
        &self.text
    }

    /// Returns the maximum number of results.
    #[must_use]
    pub const fn limit(&self) -> usize {
        self.limit
    }
}

/// A ranked search result.
#[derive(Debug, Clone, PartialEq)]
pub struct SearchHit {
    source_id: SourceId,
    title: String,
    snippet: String,
    score: f32,
}

impl SearchHit {
    /// Builds a hit produced by a search adapter.
    #[must_use]
    pub fn new(
        source_id: SourceId,
        title: impl Into<String>,
        snippet: impl Into<String>,
        score: f32,
    ) -> Self {
        Self {
            source_id,
            title: title.into(),
            snippet: snippet.into(),
            score,
        }
    }

    /// Returns the source this hit belongs to.
    #[must_use]
    pub const fn source_id(&self) -> SourceId {
        self.source_id
    }

    /// Returns the document title.
    #[must_use]
    pub fn title(&self) -> &str {
        &self.title
    }

    /// Returns a short context snippet.
    #[must_use]
    pub fn snippet(&self) -> &str {
        &self.snippet
    }

    /// Returns the relevance score (higher is better).
    #[must_use]
    pub const fn score(&self) -> f32 {
        self.score
    }
}

/// Port for the full-text index.
///
/// Implemented by the Tantivy adapter in production and by an in-memory adapter
/// in tests.
pub trait SearchIndex: Send + Sync {
    /// Adds or replaces a source document.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Search`] when the index fails.
    fn index(&self, source: &DataSource) -> Result<(), DomainError>;

    /// Removes a source document, returning whether it existed.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Search`] when the index fails.
    fn remove(&self, id: SourceId) -> Result<bool, DomainError>;

    /// Executes a validated query.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Search`] when the index fails.
    fn search(&self, query: &SearchQuery) -> Result<Vec<SearchHit>, DomainError>;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_blank_text() {
        let error = SearchQuery::new("  ").unwrap_err();

        assert!(matches!(error, DomainError::InvalidRequest { .. }));
    }

    #[test]
    fn rejects_out_of_range_limits() {
        assert!(SearchQuery::with_limit("ventas", 0).is_err());
        assert!(SearchQuery::with_limit("ventas", SearchQuery::MAX_LIMIT + 1).is_err());
    }

    #[test]
    fn normalizes_text() {
        let query = SearchQuery::with_limit("  ventas  ", 10).unwrap();

        assert_eq!(query.text(), "ventas");
        assert_eq!(query.limit(), 10);
    }
}
