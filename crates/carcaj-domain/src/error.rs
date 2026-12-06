//! Errors shared by the domain rules and its ports.

/// Errors raised by domain rules, ports and their adapters.
///
/// Infrastructure adapters map their technical failures into the
/// [`DomainError::Repository`], [`DomainError::Search`] or
/// [`DomainError::Query`] variants. Messages are local diagnostics: they must
/// never contain credentials, and engine diagnostics may echo the user's SQL,
/// so they must not be logged verbatim.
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

    /// A SQL query could not be executed or encoded.
    #[error("query error: {message}")]
    Query {
        /// Diagnostics message, already redacted.
        message: String,
    },

    /// A volume description is invalid.
    #[error("invalid volume: {reason}")]
    InvalidVolume {
        /// Human readable reason.
        reason: &'static str,
    },

    /// The operating system or a platform API failed.
    #[error("platform error: {message}")]
    Platform {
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

    /// Builds a query error.
    #[must_use]
    pub fn query(message: impl Into<String>) -> Self {
        Self::Query {
            message: message.into(),
        }
    }

    /// Builds a platform error.
    #[must_use]
    pub fn platform(message: impl Into<String>) -> Self {
        Self::Platform {
            message: message.into(),
        }
    }
}
