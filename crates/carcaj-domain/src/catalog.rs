//! Port for persisting the source catalog.

use crate::error::DomainError;
use crate::source::{DataSource, SourceId};

/// Persistence port for registered data sources.
///
/// Implemented by the SQLite adapter in production and by an in-memory adapter
/// in tests and the CLI smoke check.
pub trait SourceRepository: Send + Sync {
    /// Lists every registered source.
    ///
    /// Implementations must return sources ordered by case-insensitive name,
    /// then by identifier, so adapters stay interchangeable.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Repository`] when the backing store fails.
    fn list(&self) -> Result<Vec<DataSource>, DomainError>;

    /// Finds a source by identifier.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Repository`] when the backing store fails.
    fn find(&self, id: SourceId) -> Result<Option<DataSource>, DomainError>;

    /// Inserts or replaces a source.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Repository`] when the backing store fails.
    fn upsert(&self, source: DataSource) -> Result<(), DomainError>;

    /// Removes a source, returning whether it existed.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Repository`] when the backing store fails.
    fn remove(&self, id: SourceId) -> Result<bool, DomainError>;
}
