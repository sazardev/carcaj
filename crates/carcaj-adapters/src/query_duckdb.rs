//! `DuckDB` query adapter (planned).
//!
//! Responsibilities:
//! - open an in-process `DuckDB` connection;
//! - register sources (files, S3, relational databases, lakehouses);
//! - execute SQL with projection and predicate pushdown;
//! - stream results as Arrow record batches.
//!
//! This is the main data path of Carcaj. It must never block the UI thread:
//! callers run it on the core worker pool.
