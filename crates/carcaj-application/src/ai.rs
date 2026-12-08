//! Local language-model port and use cases.

use std::fmt;
use std::sync::Arc;

use carcaj_domain::DomainError;

/// Port for a local language model.
pub trait LanguageModel: Send + Sync {
    /// Generates a completion for the prompt.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the model fails.
    fn complete(&self, prompt: &str) -> Result<String, DomainError>;

    /// Identifier of the model, for display.
    fn model(&self) -> &str;
}

/// Use cases over a local model.
#[derive(Clone)]
pub struct AiService {
    model: Arc<dyn LanguageModel>,
}

impl fmt::Debug for AiService {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("AiService")
            .field("model", &self.model.model())
            .finish()
    }
}

impl AiService {
    /// Builds the service from the model port.
    #[must_use]
    pub fn new(model: Arc<dyn LanguageModel>) -> Self {
        Self { model }
    }

    /// Returns the model identifier.
    #[must_use]
    pub fn model(&self) -> &str {
        self.model.model()
    }

    /// Answers a free-form question.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidRequest`] for a blank question or
    /// [`DomainError::Query`] when the model fails.
    pub fn ask(&self, question: &str) -> Result<String, DomainError> {
        let question = question.trim();
        if question.is_empty() {
            return Err(DomainError::InvalidRequest {
                reason: "question must not be blank",
            });
        }

        self.model.complete(question)
    }

    /// Asks for a read-only SQL query given the catalog context.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::InvalidRequest`] for a blank question or
    /// [`DomainError::Query`] when the model fails.
    pub fn suggest_sql(&self, question: &str, context: &str) -> Result<String, DomainError> {
        let question = question.trim();
        if question.is_empty() {
            return Err(DomainError::InvalidRequest {
                reason: "question must not be blank",
            });
        }
        let prompt = format!(
            "Eres un analista de datos. Genera SOLO una consulta SQL de solo lectura \
             para DuckDB, sin explicaciones ni markdown.\n\
             Fuentes y esquema disponibles:\n{context}\n\
             Petición: {question}\nSQL:"
        );

        self.model
            .complete(&prompt)
            .map(|answer| clean_sql(&answer))
    }
}

/// Strips the Markdown fence a model may wrap around SQL.
#[must_use]
pub fn clean_sql(answer: &str) -> String {
    let mut text = answer.trim();

    if let Some(rest) = text.strip_prefix("```") {
        text = rest;
        if let Some(rest) = text
            .strip_prefix("sql")
            .or_else(|| text.strip_prefix("SQL"))
        {
            text = rest;
        }
        text = text.trim_start();
    }
    if let Some(rest) = text.strip_suffix("```") {
        text = rest;
    }

    text.trim().to_owned()
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;

    use super::*;

    #[derive(Default)]
    struct FakeModel {
        prompts: Mutex<Vec<String>>,
    }

    impl LanguageModel for FakeModel {
        fn complete(&self, prompt: &str) -> Result<String, DomainError> {
            self.prompts.lock().unwrap().push(prompt.to_owned());

            Ok("respuesta".to_owned())
        }

        fn model(&self) -> &'static str {
            "fake"
        }
    }

    fn service() -> (AiService, Arc<FakeModel>) {
        let model = Arc::new(FakeModel::default());

        (AiService::new(model.clone()), model)
    }

    #[test]
    fn asks_the_model_with_the_trimmed_question() {
        let (ai, model) = service();

        assert_eq!(ai.ask("  ¿qué es un puerto?  ").unwrap(), "respuesta");
        let prompts = model.prompts.lock().unwrap();
        assert_eq!(prompts.as_slice(), ["¿qué es un puerto?"]);
        assert_eq!(ai.model(), "fake");
    }

    #[test]
    fn rejects_blank_questions() {
        let (ai, _model) = service();

        assert!(ai.ask("   ").is_err());
        assert!(ai.suggest_sql("   ", "contexto").is_err());
    }

    #[test]
    fn builds_a_sql_prompt_with_the_context() {
        let (ai, model) = service();

        ai.suggest_sql("top ventas", "ventas: region, total")
            .unwrap();

        let prompts = model.prompts.lock().unwrap();
        let prompt = prompts[0].clone();
        assert!(prompt.contains("ventas: region, total"));
        assert!(prompt.contains("top ventas"));
        assert!(prompt.contains("solo lectura"));
    }

    #[test]
    fn strips_markdown_fences_from_sql() {
        assert_eq!(clean_sql("```sql\nSELECT 1;\n```"), "SELECT 1;");
        assert_eq!(clean_sql("  SELECT 2;  "), "SELECT 2;");
        assert_eq!(clean_sql("```\nSELECT 3;\n```"), "SELECT 3;");
    }
}
