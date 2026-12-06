//! Errors shared by the domain rules and its ports.

/// Errors raised by domain rules, ports and their adapters.
///
/// Infrastructure adapters map their technical failures into the
/// [`DomainError::Repository`] or [`DomainError::Search`] variants. The
/// message is for diagnostics only and must never contain credentials or
/// user data.
#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum DomainError {
    /// A data source definition is invalid.
    #[error("invalid source: {reason}")]
    InvalidSource {
        /// Human readable reason.
        reason: &'static str,
    },

    /// A search or query request is invalid.
    #[error("invalid request: {reason}")]
    InvalidRequest {
        /// Human readable reason.
        reason: &'static str,
    },

    /// The source catalog could not be read or written.
    #[error("source catalog error: {message}")]
    Repository {
        /// Diagnostics message, already redacted.
        message: String,
    },

    /// The search index could not be read or written.
    #[error("search index error: {message}")]
    Search {
        /// Diagnostics message, already redacted.
        message: String,
    },
}

impl DomainError {
    /// Builds a catalog error.
    #[must_use]
    pub fn repository(message: impl Into<String>) -> Self {
        Self::Repository {
            message: message.into(),
        }
    }

    /// Builds a search-index error.
    #[must_use]
    pub fn search(message: impl Into<String>) -> Self {
        Self::Search {
            message: message.into(),
        }
    }
}
