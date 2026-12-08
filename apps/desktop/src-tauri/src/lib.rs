//! Tauri shell for the Carcaj desktop UI.
//!
//! This crate translates IPC into calls on `carcaj_core` and never touches data
//! engines directly. Tabular results cross the bridge as Arrow IPC bytes.

use carcaj_core::{
    Carcaj, DataSource, Query, SearchHit, SearchQuery, SourceId, SourceKind, TableSchema, Volume,
};
use serde::Serialize;
use tauri::{Manager, State};

/// Core information shown by the UI.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct CoreInfo {
    version: &'static str,
    architecture: &'static str,
    flavor: &'static str,
    sources: usize,
}

/// A registered source, safe to send to the webview (no secrets).
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SourceDto {
    id: String,
    name: String,
    kind: String,
    location: String,
}

impl From<&DataSource> for SourceDto {
    fn from(source: &DataSource) -> Self {
        Self {
            id: source.id().to_string(),
            name: source.name().to_owned(),
            kind: source.kind().as_str().to_owned(),
            location: source.location().to_owned(),
        }
    }
}

/// A search hit, safe to send to the webview.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SearchHitDto {
    source_id: String,
    title: String,
    snippet: String,
    score: f32,
}

impl From<SearchHit> for SearchHitDto {
    fn from(hit: SearchHit) -> Self {
        Self {
            source_id: hit.source_id().to_string(),
            title: hit.title().to_owned(),
            snippet: hit.snippet().to_owned(),
            score: hit.score(),
        }
    }
}

/// A mounted volume, safe to send to the webview.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct VolumeDto {
    id: String,
    label: Option<String>,
    mount_point: String,
    kind: String,
    read_only: bool,
    total_bytes: u64,
    available_bytes: u64,
    file_system: Option<String>,
}

impl From<Volume> for VolumeDto {
    fn from(volume: Volume) -> Self {
        Self {
            id: volume.id().as_str().to_owned(),
            label: volume.label().map(ToOwned::to_owned),
            mount_point: volume.mount_point().to_string_lossy().into_owned(),
            kind: volume.kind().as_str().to_owned(),
            read_only: volume.read_only(),
            total_bytes: volume.total_bytes(),
            available_bytes: volume.available_bytes(),
            file_system: volume.file_system().map(ToOwned::to_owned),
        }
    }
}

/// One column of a source table.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ColumnSchemaDto {
    name: String,
    data_type: String,
}

/// One table exposed by a source.
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct TableSchemaDto {
    name: String,
    columns: Vec<ColumnSchemaDto>,
}

impl From<TableSchema> for TableSchemaDto {
    fn from(table: TableSchema) -> Self {
        Self {
            name: table.name().to_owned(),
            columns: table
                .columns()
                .iter()
                .map(|column| ColumnSchemaDto {
                    name: column.name().to_owned(),
                    data_type: column.data_type().to_owned(),
                })
                .collect(),
        }
    }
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

/// Lists every registered source.
#[tauri::command]
fn list_sources(core: State<'_, Carcaj>) -> Result<Vec<SourceDto>, String> {
    core.catalog()
        .list()
        .map(|sources| sources.iter().map(SourceDto::from).collect())
        .map_err(|error| error.to_string())
}

/// Registers a source and indexes it for search.
#[tauri::command]
fn add_source(
    core: State<'_, Carcaj>,
    name: String,
    kind: String,
    location: String,
) -> Result<SourceDto, String> {
    let kind = SourceKind::try_from(kind.as_str()).map_err(|error| error.to_string())?;
    let source = core
        .catalog()
        .register(name, kind, location)
        .map_err(|error| error.to_string())?;

    Ok(SourceDto::from(&source))
}

/// Removes a source by id.
#[tauri::command]
fn remove_source(core: State<'_, Carcaj>, id: String) -> Result<bool, String> {
    let id = id.parse::<SourceId>().map_err(|error| error.to_string())?;

    core.catalog().remove(id).map_err(|error| error.to_string())
}

/// Searches the indexed source metadata.
#[tauri::command]
fn search_sources(
    core: State<'_, Carcaj>,
    text: String,
    limit: Option<usize>,
) -> Result<Vec<SearchHitDto>, String> {
    let query =
        SearchQuery::with_limit(text, limit.unwrap_or(20)).map_err(|error| error.to_string())?;

    core.search()
        .search(&query)
        .map(|hits| hits.into_iter().map(SearchHitDto::from).collect())
        .map_err(|error| error.to_string())
}

/// Lists mounted volumes: external disks, USB media and network shares.
#[tauri::command]
async fn list_volumes(core: State<'_, Carcaj>) -> Result<Vec<VolumeDto>, String> {
    let core = core.inner().clone();

    tauri::async_runtime::spawn_blocking(move || {
        let media = core
            .media()
            .ok_or_else(|| "media support is not enabled".to_owned())?;

        media
            .list()
            .map(|volumes| volumes.into_iter().map(VolumeDto::from).collect())
            .map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Runs SQL and returns an Arrow IPC stream as raw bytes.
///
/// The blocking engine work happens on Tauri's blocking pool, never on the
/// webview thread.
#[tauri::command]
async fn run_query(
    core: State<'_, Carcaj>,
    sql: String,
    max_rows: Option<usize>,
    offset: Option<usize>,
) -> Result<tauri::ipc::Response, String> {
    let core = core.inner().clone();

    let bytes = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<u8>, String> {
        let mut query = Query::new(sql).map_err(|error| error.to_string())?;

        if let Some(max_rows) = max_rows {
            query = query
                .with_max_rows(max_rows)
                .map_err(|error| error.to_string())?;
        }
        if let Some(offset) = offset {
            query = query.with_offset(offset);
        }

        core.query()
            .execute(&query)
            .and_then(|result| result.to_ipc())
            .map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())??;

    Ok(tauri::ipc::Response::new(bytes))
}

/// Interrupts the query currently running, if any.
#[tauri::command]
fn cancel_query(core: State<'_, Carcaj>) -> Result<(), String> {
    core.query().cancel().map_err(|error| error.to_string())
}

/// Describes the tables and columns a registered source exposes.
#[tauri::command]
fn describe_source(core: State<'_, Carcaj>, id: String) -> Result<Vec<TableSchemaDto>, String> {
    let source = core
        .catalog()
        .list()
        .map_err(|error| error.to_string())?
        .into_iter()
        .find(|source| source.id().to_string() == id)
        .ok_or_else(|| "source not found".to_owned())?;

    core.query()
        .describe(&source)
        .map(|tables| tables.into_iter().map(TableSchemaDto::from).collect())
        .map_err(|error| error.to_string())
}

/// Checks a location before registering it, returning the tables it exposes.
#[tauri::command]
fn test_source(
    core: State<'_, Carcaj>,
    name: String,
    kind: String,
    location: String,
) -> Result<Vec<TableSchemaDto>, String> {
    let kind = SourceKind::try_from(kind.as_str()).map_err(|error| error.to_string())?;
    let source = DataSource::new(name, kind, location).map_err(|error| error.to_string())?;

    core.query()
        .describe(&source)
        .map(|tables| tables.into_iter().map(TableSchemaDto::from).collect())
        .map_err(|error| error.to_string())
}

/// Starts the desktop shell.
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let core = Carcaj::open(data_dir.join("carcaj.db"))?;
            app.manage(core);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            core_info,
            list_sources,
            add_source,
            remove_source,
            search_sources,
            list_volumes,
            run_query,
            cancel_query,
            describe_source,
            test_source
        ])
        .run(tauri::generate_context!())
        .unwrap_or_else(|error| {
            eprintln!("carcaj-desktop: no se pudo iniciar: {error}");
            std::process::exit(1);
        });
}
