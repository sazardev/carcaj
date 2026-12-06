//! Tantivy search adapter (planned).
//!
//! Responsibilities:
//! - own the on-disk inverted index;
//! - implement [`carcaj_domain::SearchIndex`];
//! - tokenize with language-aware analyzers (Spanish and English);
//! - rank results and produce safe snippets.
//!
//! The in-memory adapter is the reference implementation until this lands.
