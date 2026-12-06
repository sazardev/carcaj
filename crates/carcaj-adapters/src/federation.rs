//! Federated source adapters (planned).
//!
//! `DuckDB` is the single door to external data. Planned extensions:
//!
//! | Source | Mechanism |
//! | --- | --- |
//! | Local files (Parquet, CSV, JSON, Arrow) | `read_*` functions |
//! | S3-compatible storage | `httpfs` |
//! | PostgreSQL | `postgres_scanner` |
//! | MySQL | `mysql_scanner` |
//! | SQLite | `sqlite_scanner` |
//! | Iceberg | `iceberg` |
//! | Delta Lake | `delta` |
//!
//! Credentials never live in SQL text or logs: they are resolved from the OS
//! keychain and passed through the engine configuration.
