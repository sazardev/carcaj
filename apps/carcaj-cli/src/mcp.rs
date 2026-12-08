//! MCP (Model Context Protocol) server over stdio.
//!
//! `carcaj mcp` speaks JSON-RPC 2.0, one message per line, so an agent can
//! control the core: list/register sources, describe schemas and run SQL.
//! Tools return MCP `content` blocks; engine failures set `isError` instead of
//! breaking the session.

use std::error::Error;
use std::io::{BufRead, Write};

use carcaj_core::Carcaj;
use serde_json::{Value, json};

use crate::mcp_tools::{run_tool, tools};

const PROTOCOL_VERSION: &str = "2025-06-18";

/// Serves the core over stdio until the client closes the pipe.
///
/// # Errors
///
/// Returns an error when stdio cannot be read or written.
pub(crate) fn serve(core: &Carcaj) -> Result<(), Box<dyn Error>> {
    let stdin = std::io::stdin();
    let mut out = std::io::stdout().lock();

    for line in stdin.lock().lines() {
        let line = line?;
        if line.trim().is_empty() {
            continue;
        }
        let response = match serde_json::from_str::<Value>(&line) {
            Ok(request) => handle(core, &request),
            Err(error) => Some(error_response(Value::Null, -32700, &error.to_string())),
        };
        if let Some(response) = response {
            writeln!(out, "{response}")?;
            out.flush()?;
        }
    }

    Ok(())
}

fn handle(core: &Carcaj, request: &Value) -> Option<Value> {
    let method = request.get("method")?.as_str()?;
    let id = request.get("id").cloned()?;
    let result = match method {
        "initialize" => Ok(initialize()),
        "ping" => Ok(json!({})),
        "tools/list" => Ok(json!({ "tools": tools() })),
        "tools/call" => Ok(call_tool(
            core,
            request.get("params").unwrap_or(&Value::Null),
        )),
        other => Err((-32601, format!("method not found: {other}"))),
    };

    Some(match result {
        Ok(value) => json!({ "jsonrpc": "2.0", "id": id, "result": value }),
        Err((error_code, message)) => error_response(id, error_code, &message),
    })
}

fn initialize() -> Value {
    json!({
        "protocolVersion": PROTOCOL_VERSION,
        "capabilities": { "tools": {} },
        "serverInfo": { "name": "carcaj", "version": Carcaj::VERSION },
    })
}

// `id` comes from the parsed request and is consumed into the response.
#[allow(clippy::needless_pass_by_value)]
fn error_response(id: Value, code: i64, message: &str) -> Value {
    json!({ "jsonrpc": "2.0", "id": id, "error": { "code": code, "message": message } })
}

fn call_tool(core: &Carcaj, params: &Value) -> Value {
    let name = params
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let arguments = params.get("arguments").unwrap_or(&Value::Null);

    match run_tool(core, name, arguments) {
        Ok(text) => json!({ "content": [{ "type": "text", "text": text }], "isError": false }),
        Err(message) => {
            json!({ "content": [{ "type": "text", "text": message }], "isError": true })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn core() -> (tempfile::TempDir, Carcaj) {
        let directory = tempfile::tempdir().unwrap();
        let core = Carcaj::open(directory.path().join("carcaj.db")).unwrap();

        (directory, core)
    }

    #[allow(clippy::needless_pass_by_value)] // ergonomic in tests
    fn request(core: &Carcaj, value: Value) -> Value {
        handle(core, &value).unwrap()
    }

    #[test]
    fn answers_initialize() {
        let (_directory, core) = core();

        let response = request(
            &core,
            json!({ "jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {} }),
        );

        assert_eq!(response["result"]["protocolVersion"], PROTOCOL_VERSION);
        assert!(response["result"]["capabilities"]["tools"].is_object());
        assert_eq!(response["result"]["serverInfo"]["name"], "carcaj");
    }

    #[test]
    fn ignores_notifications() {
        let (_directory, core) = core();

        assert!(
            handle(
                &core,
                &json!({ "jsonrpc": "2.0", "method": "notifications/initialized" })
            )
            .is_none()
        );
    }

    #[test]
    fn reports_tool_errors_as_content() {
        let (_directory, core) = core();

        let response = request(
            &core,
            json!({
                "jsonrpc": "2.0", "id": 6, "method": "tools/call",
                "params": { "name": "nope", "arguments": {} }
            }),
        );

        assert_eq!(response["result"]["isError"], true);
        assert!(
            response["result"]["content"][0]["text"]
                .as_str()
                .unwrap()
                .contains("unknown tool")
        );
    }

    #[test]
    fn rejects_unknown_methods() {
        let (_directory, core) = core();

        let response = request(
            &core,
            json!({ "jsonrpc": "2.0", "id": 7, "method": "resources/list" }),
        );

        assert_eq!(response["error"]["code"], -32601);
    }
}
