//! Ollama language-model adapter.
//!
//! Talks to a local Ollama server over HTTP (`/api/generate`, no streaming).
//! The endpoint defaults to localhost: data never leaves the machine.

use std::fmt;
use std::time::Duration;

use carcaj_application::LanguageModel;
use carcaj_domain::DomainError;
use reqwest::blocking::Client;
use serde_json::{Value, json};

const DEFAULT_ENDPOINT: &str = "http://127.0.0.1:11434";
const DEFAULT_MODEL: &str = "qwen2.5:0.5b";
const TIMEOUT: Duration = Duration::from_secs(120);

/// Local Ollama-backed language model.
pub struct OllamaLanguageModel {
    client: Client,
    endpoint: String,
    model: String,
}

impl fmt::Debug for OllamaLanguageModel {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter
            .debug_struct("OllamaLanguageModel")
            .field("endpoint", &self.endpoint)
            .field("model", &self.model)
            .finish_non_exhaustive()
    }
}

impl OllamaLanguageModel {
    /// Builds the adapter for an endpoint and model.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the HTTP client cannot be built.
    pub fn new(endpoint: impl Into<String>, model: impl Into<String>) -> Result<Self, DomainError> {
        let client = Client::builder()
            .timeout(TIMEOUT)
            .build()
            .map_err(map_reqwest)?;

        Ok(Self {
            client,
            endpoint: endpoint.into().trim_end_matches('/').to_owned(),
            model: model.into(),
        })
    }

    /// Reads the endpoint and model from `CARCAJ_OLLAMA_URL` / `CARCAJ_MODEL`.
    ///
    /// # Errors
    ///
    /// Returns [`DomainError::Query`] when the HTTP client cannot be built.
    pub fn from_env(model: Option<&str>) -> Result<Self, DomainError> {
        let endpoint =
            std::env::var("CARCAJ_OLLAMA_URL").unwrap_or_else(|_| DEFAULT_ENDPOINT.to_owned());
        let model = model
            .map(ToOwned::to_owned)
            .or_else(|| std::env::var("CARCAJ_MODEL").ok())
            .unwrap_or_else(|| DEFAULT_MODEL.to_owned());

        Self::new(endpoint, model)
    }
}

impl LanguageModel for OllamaLanguageModel {
    fn complete(&self, prompt: &str) -> Result<String, DomainError> {
        let response = self
            .client
            .post(format!("{}/api/generate", self.endpoint))
            .json(&json!({ "model": self.model, "prompt": prompt, "stream": false }))
            .send()
            .map_err(map_reqwest)?;
        let status = response.status();
        let body: Value = response.json().map_err(map_reqwest)?;

        if !status.is_success() {
            return Err(DomainError::query(format!(
                "ollama: {} {body}",
                status.as_u16()
            )));
        }
        body.get("response")
            .and_then(Value::as_str)
            .map(str::trim)
            .filter(|text| !text.is_empty())
            .map(ToOwned::to_owned)
            .ok_or_else(|| DomainError::query("ollama: empty response"))
    }

    fn model(&self) -> &str {
        &self.model
    }
}

// `map_err` passes the error by value; a reference would force closures.
#[allow(clippy::needless_pass_by_value)]
fn map_reqwest(error: reqwest::Error) -> DomainError {
    DomainError::query(format!("ollama: {error}"))
}

#[cfg(test)]
mod tests {
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::thread;

    use super::*;

    fn serve(status: &str, body: &'static str) -> (String, thread::JoinHandle<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let address = listener.local_addr().unwrap();
        let status = status.to_owned();
        let handle = thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let request = read_request(&mut stream);
            let response = format!(
                "HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            stream.write_all(response.as_bytes()).unwrap();

            String::from_utf8_lossy(&request).into_owned()
        });

        (format!("http://{address}"), handle)
    }

    fn read_request(stream: &mut std::net::TcpStream) -> Vec<u8> {
        let mut request = Vec::new();
        let mut buffer = [0_u8; 4096];
        loop {
            match stream.read(&mut buffer) {
                Ok(0) | Err(_) => break,
                Ok(read) => {
                    request.extend_from_slice(&buffer[..read]);
                    if body_complete(&request) {
                        break;
                    }
                }
            }
        }

        request
    }

    fn body_complete(request: &[u8]) -> bool {
        let text = String::from_utf8_lossy(request);
        let Some((headers, body)) = text.split_once("\r\n\r\n") else {
            return false;
        };
        let length = headers
            .lines()
            .find_map(|line| {
                let (name, value) = line.split_once(':')?;
                name.eq_ignore_ascii_case("content-length")
                    .then(|| value.trim().parse::<usize>().ok())?
            })
            .unwrap_or(0);

        body.len() >= length
    }

    #[test]
    fn sends_the_prompt_and_returns_the_text() {
        let (endpoint, server) = serve("200 OK", r#"{"response":" hola mundo "}"#);
        let model = OllamaLanguageModel::new(endpoint, "test-model").unwrap();

        assert_eq!(model.complete("¿qué tal?").unwrap(), "hola mundo");
        let request = server.join().unwrap();
        assert!(request.contains("\"model\":\"test-model\""));
        assert!(request.contains("\"prompt\":\"¿qué tal?\""));
        assert!(request.contains("/api/generate"));
    }

    #[test]
    fn maps_server_errors() {
        let (endpoint, server) = serve(
            "500 Internal Server Error",
            r#"{"error":"model not found"}"#,
        );
        let model = OllamaLanguageModel::new(endpoint, "missing").unwrap();

        let error = model.complete("hola").unwrap_err();
        server.join().unwrap();

        assert!(error.to_string().contains("ollama"));
    }

    #[test]
    fn maps_empty_responses() {
        let (endpoint, server) = serve("200 OK", r#"{"response":""}"#);
        let model = OllamaLanguageModel::new(endpoint, "test").unwrap();

        assert!(model.complete("hola").is_err());
        server.join().unwrap();
    }
}
