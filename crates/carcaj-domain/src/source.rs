//! Data source entities and identifiers.

use std::fmt;
use std::str::FromStr;

use uuid::Uuid;

use crate::error::DomainError;

/// Stable identifier of a data source.
///
/// Wraps a UUID v7, which is time-ordered and therefore friendly for database
/// keys and sorted listings.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct SourceId(Uuid);

impl SourceId {
    /// Creates a new time-ordered identifier.
    #[must_use]
    pub fn new() -> Self {
        Self(Uuid::now_v7())
    }

    /// Wraps an existing UUID (for example when rehydrating from storage).
    #[must_use]
    pub const fn from_uuid(uuid: Uuid) -> Self {
        Self(uuid)
    }

    /// Returns the inner UUID.
    #[must_use]
    pub const fn as_uuid(self) -> Uuid {
        self.0
    }
}

impl Default for SourceId {
    fn default() -> Self {
        Self::new()
    }
}

impl fmt::Display for SourceId {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.fmt(formatter)
    }
}

impl FromStr for SourceId {
    type Err = uuid::Error;

    fn from_str(value: &str) -> Result<Self, Self::Err> {
        Ok(Self(Uuid::from_str(value)?))
    }
}

impl From<Uuid> for SourceId {
    fn from(value: Uuid) -> Self {
        Self(value)
    }
}

impl From<SourceId> for Uuid {
    fn from(value: SourceId) -> Self {
        value.0
    }
}

/// Family of a data source.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum SourceKind {
    /// A local file or directory.
    LocalFile,
    /// An S3-compatible object store.
    ObjectStorage,
    /// A relational database.
    RelationalDatabase,
    /// A lakehouse table format (Iceberg, Delta).
    Lakehouse,
}

impl SourceKind {
    /// Stable lowercase label used in storage and IPC.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::LocalFile => "local_file",
            Self::ObjectStorage => "object_storage",
            Self::RelationalDatabase => "relational_database",
            Self::Lakehouse => "lakehouse",
        }
    }
}

/// A registered, queryable data source.
///
/// The `location` is a human readable locator (path, URL without credentials,
/// or connection label). Secrets are never stored here: they live in the
/// operating system keychain and are referenced separately.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DataSource {
    id: SourceId,
    name: String,
    kind: SourceKind,
    location: String,
}

impl DataSource {
    /// Creates a new source with a fresh identifier.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidSource`] when the name or the location is
    /// blank.
    pub fn new(
        name: impl Into<String>,
        kind: SourceKind,
        location: impl Into<String>,
    ) -> Result<Self, DomainError> {
        Self::with_id(SourceId::new(), name, kind, location)
    }

    /// Rehydrates a source with a known identifier.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidSource`] when the name or the location is
    /// blank.
    pub fn with_id(
        id: SourceId,
        name: impl Into<String>,
        kind: SourceKind,
        location: impl Into<String>,
    ) -> Result<Self, DomainError> {
        let name = name.into().trim().to_owned();
        let location = location.into().trim().to_owned();

        if name.is_empty() {
            return Err(DomainError::InvalidSource {
                reason: "name must not be blank",
            });
        }
        if location.is_empty() {
            return Err(DomainError::InvalidSource {
                reason: "location must not be blank",
            });
        }

        Ok(Self {
            id,
            name,
            kind,
            location,
        })
    }

    /// Returns the identifier.
    #[must_use]
    pub const fn id(&self) -> SourceId {
        self.id
    }

    /// Returns the display name.
    #[must_use]
    pub fn name(&self) -> &str {
        &self.name
    }

    /// Returns the source family.
    #[must_use]
    pub const fn kind(&self) -> SourceKind {
        self.kind
    }

    /// Returns the non-secret locator.
    #[must_use]
    pub fn location(&self) -> &str {
        &self.location
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trims_valid_input() {
        let source = DataSource::new(
            "  ventas  ",
            SourceKind::LocalFile,
            " /data/ventas.parquet ",
        )
        .unwrap();

        assert_eq!(source.name(), "ventas");
        assert_eq!(source.location(), "/data/ventas.parquet");
        assert_eq!(source.kind(), SourceKind::LocalFile);
    }

    #[test]
    fn rejects_blank_name() {
        let error = DataSource::new("   ", SourceKind::LocalFile, "/tmp/data").unwrap_err();

        assert!(matches!(error, DomainError::InvalidSource { .. }));
    }

    #[test]
    fn rejects_blank_location() {
        let error = DataSource::new("ventas", SourceKind::LocalFile, " ").unwrap_err();

        assert!(matches!(error, DomainError::InvalidSource { .. }));
    }

    #[test]
    fn identifiers_are_unique() {
        assert_ne!(SourceId::new(), SourceId::new());
    }

    #[test]
    fn identifiers_round_trip_through_text() {
        let id = SourceId::new();
        let parsed: SourceId = id.to_string().parse().unwrap();

        assert_eq!(id, parsed);
    }
}
