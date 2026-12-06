//! SQLite catalog adapter (planned).
//!
//! Responsibilities:
//! - own the on-disk catalog (`SQLite`, bundled through `rusqlite`);
//! - run schema migrations at startup;
//! - implement [`carcaj_domain::SourceRepository`];
//! - store only metadata and secret *references*, never credentials.
//!
//! It lands with the first persistence milestone. See `SPEC.md` (FR-005).
