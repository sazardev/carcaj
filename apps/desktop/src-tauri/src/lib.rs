//! Tauri shell for the Carcaj desktop UI.
//!
//! This crate is deliberately thin: it translates IPC into calls on
//! `carcaj_core` and never touches data engines directly.

use carcaj_core::Carcaj;
use serde::Serialize;
use tauri::State;

/// Core information shown by the foundation UI.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CoreInfo {
    version: &'static str,
    architecture: &'static str,
    flavor: &'static str,
    sources: usize,
}

/// Returns a small snapshot of the core.
#[tauri::command]
fn core_info(core: State<'_, Carcaj>) -> Result<CoreInfo, String> {
    let sources = core.catalog().list().map_err(|error| error.to_string())?;

    Ok(CoreInfo {
        version: Carcaj::VERSION,
        architecture: "clean architecture · ports and adapters",
        flavor: Carcaj::flavor(),
        sources: sources.len(),
    })
}

/// Starts the desktop shell.
pub fn run() {
    tauri::Builder::default()
        .manage(Carcaj::in_memory())
        .invoke_handler(tauri::generate_handler![core_info])
        .run(tauri::generate_context!())
        .unwrap_or_else(|error| {
            eprintln!("carcaj-desktop: no se pudo iniciar: {error}");
            std::process::exit(1);
        });
}
