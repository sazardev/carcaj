//! Carcaj adapters: implementations of the ports declared by the inner layers.
//!
//! Adapters are the only place allowed to touch I/O, databases, files or
//! third-party engines. Every module here must depend on `carcaj-domain`
//! (and eventually `carcaj-application`), never on `carcaj-core` or the UI.
#![cfg_attr(test, allow(clippy::unwrap_used, clippy::expect_used, clippy::panic))]

#[cfg(feature = "ai")]
pub mod ai_ollama;
#[cfg(feature = "sqlite")]
pub mod catalog_sqlite;
#[cfg(feature = "duckdb")]
pub mod federation;
#[cfg(all(feature = "duckdb", feature = "sqlite"))]
pub mod federation_sqlite;
#[cfg(feature = "media")]
pub mod media_sysinfo;
#[cfg(feature = "memory")]
pub mod memory;
#[cfg(feature = "duckdb")]
pub mod query_duckdb;
#[cfg(feature = "duckdb")]
mod query_paging;
#[cfg(feature = "duckdb")]
#[cfg(feature = "tantivy")]
pub mod search_tantivy;
#[cfg(all(feature = "duckdb", feature = "sqlite"))]
mod sqlite_types;
