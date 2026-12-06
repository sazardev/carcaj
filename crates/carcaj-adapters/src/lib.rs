//! Carcaj adapters: implementations of the ports declared by the inner layers.
//!
//! Adapters are the only place allowed to touch I/O, databases, files or
//! third-party engines. Every module here must depend on `carcaj-domain`
//! (and eventually `carcaj-application`), never on `carcaj-core` or the UI.
#![cfg_attr(test, allow(clippy::unwrap_used, clippy::expect_used, clippy::panic))]

pub mod catalog_sqlite;
pub mod federation;
pub mod memory;
pub mod query_duckdb;
pub mod search_tantivy;
