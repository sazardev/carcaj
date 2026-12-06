//! In-memory adapters.
//!
//! They are the reference implementations of the ports: used by unit tests, the
//! CLI smoke check and the desktop shell until the persistent adapters land.

use std::collections::BTreeMap;
use std::sync::RwLock;

use carcaj_application::{Query, QueryExecutor, QueryResult};
use carcaj_domain::{
    DataSource, DomainError, SearchHit, SearchIndex, SearchQuery, SourceId, SourceRepository,
};

/// Thread-safe in-memory source catalog.
#[derive(Debug, Default)]
pub struct InMemorySourceRepository {
    sources: RwLock<BTreeMap<SourceId, DataSource>>,
}

impl SourceRepository for InMemorySourceRepository {
    fn list(&self) -> Result<Vec<DataSource>, DomainError> {
        let sources = self
            .sources
            .read()
            .map_err(|_| DomainError::repository("catalog lock poisoned"))?;
        let mut ordered: Vec<DataSource> = sources.values().cloned().collect();
        ordered.sort_by_key(|source| (source.name().to_lowercase(), source.id()));

        Ok(ordered)
    }

    fn find(&self, id: SourceId) -> Result<Option<DataSource>, DomainError> {
        let sources = self
            .sources
            .read()
            .map_err(|_| DomainError::repository("catalog lock poisoned"))?;

        Ok(sources.get(&id).cloned())
    }

    fn upsert(&self, source: DataSource) -> Result<(), DomainError> {
        let mut sources = self
            .sources
            .write()
            .map_err(|_| DomainError::repository("catalog lock poisoned"))?;

        sources.insert(source.id(), source);
        Ok(())
    }

    fn remove(&self, id: SourceId) -> Result<bool, DomainError> {
        let mut sources = self
            .sources
            .write()
            .map_err(|_| DomainError::repository("catalog lock poisoned"))?;

        Ok(sources.remove(&id).is_some())
    }
}

/// Thread-safe in-memory full-text index.
///
/// Matching is a case-insensitive substring search: good enough for tests and
/// the foundation, not for production scale. The Tantivy adapter is the real
/// one.
#[derive(Debug, Default)]
pub struct InMemorySearchIndex {
    documents: RwLock<BTreeMap<SourceId, SearchDocument>>,
}

#[derive(Debug, Clone)]
struct SearchDocument {
    title: String,
    body: String,
    haystack: String,
}

impl SearchDocument {
    fn from_source(source: &DataSource) -> Self {
        let title = source.name().to_owned();
        let body = source.location().to_owned();
        let haystack = format!("{title} {body}").to_lowercase();

        Self {
            title,
            body,
            haystack,
        }
    }

    fn matches(&self, needle: &str) -> bool {
        self.haystack.contains(needle)
    }

    fn snippet(&self) -> String {
        const MAX_CHARS: usize = 120;

        match self.body.char_indices().nth(MAX_CHARS) {
            Some((index, _)) => format!("{}…", &self.body[..index]),
            None => self.body.clone(),
        }
    }
}

impl SearchIndex for InMemorySearchIndex {
    fn index(&self, source: &DataSource) -> Result<(), DomainError> {
        let mut documents = self
            .documents
            .write()
            .map_err(|_| DomainError::search("search index lock poisoned"))?;

        documents.insert(source.id(), SearchDocument::from_source(source));
        Ok(())
    }

    fn remove(&self, id: SourceId) -> Result<bool, DomainError> {
        let mut documents = self
            .documents
            .write()
            .map_err(|_| DomainError::search("search index lock poisoned"))?;

        Ok(documents.remove(&id).is_some())
    }

    fn search(&self, query: &SearchQuery) -> Result<Vec<SearchHit>, DomainError> {
        let documents = self
            .documents
            .read()
            .map_err(|_| DomainError::search("search index lock poisoned"))?;
        let needle = query.text().to_lowercase();

        let mut hits: Vec<SearchHit> = documents
            .iter()
            .filter(|(_, document)| document.matches(&needle))
            .map(|(id, document)| {
                SearchHit::new(*id, document.title.clone(), document.snippet(), 1.0)
            })
            .collect();

        hits.sort_by(|left, right| left.title().cmp(right.title()));
        hits.truncate(query.limit());

        Ok(hits)
    }
}

/// Query executor for flavors without a query engine.
///
/// It fails explicitly instead of pretending to run SQL.
#[derive(Debug, Default, Clone, Copy)]
pub struct UnavailableQueryExecutor;

impl QueryExecutor for UnavailableQueryExecutor {
    fn execute(&self, _query: &Query) -> Result<QueryResult, DomainError> {
        Err(DomainError::query(
            "no query engine is enabled in this flavor",
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use carcaj_domain::SourceKind;

    #[test]
    fn catalog_round_trip() {
        let repository = InMemorySourceRepository::default();
        let source =
            DataSource::new("ventas", SourceKind::LocalFile, "/data/ventas.parquet").unwrap();

        repository.upsert(source.clone()).unwrap();

        assert_eq!(repository.list().unwrap(), vec![source.clone()]);
        assert_eq!(repository.find(source.id()).unwrap(), Some(source.clone()));
        assert!(repository.remove(source.id()).unwrap());
        assert!(!repository.remove(source.id()).unwrap());
        assert_eq!(repository.list().unwrap(), Vec::<DataSource>::new());
    }

    #[test]
    fn search_finds_indexed_sources() {
        let index = InMemorySearchIndex::default();
        let ventas =
            DataSource::new("Ventas 2026", SourceKind::LocalFile, "/data/ventas.parquet").unwrap();
        let clientes = DataSource::new(
            "Clientes",
            SourceKind::RelationalDatabase,
            "postgres://clientes",
        )
        .unwrap();

        index.index(&ventas).unwrap();
        index.index(&clientes).unwrap();

        let hits = index.search(&SearchQuery::new("ventas").unwrap()).unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].source_id(), ventas.id());

        let limited = index
            .search(&SearchQuery::with_limit("e", 1).unwrap())
            .unwrap();
        assert_eq!(limited.len(), 1);
    }

    #[test]
    fn unavailable_executor_reports_the_flavor() {
        let query = Query::new("SELECT 1").unwrap();

        let result = UnavailableQueryExecutor.execute(&query);

        assert!(matches!(result, Err(DomainError::Query { .. })));
    }
}
