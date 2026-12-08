//! Carcaj application layer.
//!
//! Use cases that orchestrate domain ports. This crate knows *what* must happen
//! but never *how* a technology implements it: no `DuckDB`, Tantivy, SQLite,
//! Tauri or React here.
#![cfg_attr(test, allow(clippy::unwrap_used, clippy::expect_used, clippy::panic))]

pub mod ai;
pub mod catalog;
pub mod media;
pub mod query;
pub mod schema;
pub mod search;

pub use ai::{AiService, LanguageModel};
pub use catalog::CatalogService;
pub use media::MediaService;
pub use query::{Query, QueryExecutor, QueryResult, QueryService};
pub use schema::{ColumnSchema, TableSchema};
pub use search::SearchService;
