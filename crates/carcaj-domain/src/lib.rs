//! Carcaj domain layer.
//!
//! Entities, value objects and ports (traits) that express the business rules.
//! This crate is pure: it must not depend on I/O, databases, UI frameworks or
//! any engine. See `ARCHITECTURE.md` for the dependency rule.
#![cfg_attr(test, allow(clippy::unwrap_used, clippy::expect_used, clippy::panic))]

pub mod catalog;
pub mod error;
pub mod search;
pub mod source;
pub mod volume;

pub use catalog::SourceRepository;
pub use error::DomainError;
pub use search::{SearchHit, SearchIndex, SearchQuery};
pub use source::{DataSource, SourceId, SourceKind, UnknownSourceKind};
pub use volume::{Volume, VolumeId, VolumeKind, VolumeProvider};
