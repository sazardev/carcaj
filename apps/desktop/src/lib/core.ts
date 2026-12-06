import { invoke } from "@tauri-apps/api/core"

/** Snapshot returned by the Tauri `core_info` command. */
export type CoreInfo = {
  readonly version: string
  readonly architecture: string
  readonly flavor: string
  readonly sources: number
}

/** A registered data source (never contains secrets). */
export type Source = {
  readonly id: string
  readonly name: string
  readonly kind: string
  readonly location: string
}

/** Payload for registering a source. */
export type NewSource = {
  readonly name: string
  readonly kind: string
  readonly location: string
}

/** A full-text search hit over source metadata. */
export type SearchHit = {
  readonly sourceId: string
  readonly title: string
  readonly snippet: string
  readonly score: number
}

export async function readCoreInfo(): Promise<CoreInfo> {
  return invoke<CoreInfo>("core_info")
}

export async function listSources(): Promise<Source[]> {
  return invoke<Source[]>("list_sources")
}

export async function addSource(source: NewSource): Promise<Source> {
  return invoke<Source>("add_source", { ...source })
}

export async function removeSource(id: string): Promise<boolean> {
  return invoke<boolean>("remove_source", { id })
}

export async function searchSources(text: string, limit = 20): Promise<SearchHit[]> {
  return invoke<SearchHit[]>("search_sources", { text, limit })
}

/** Runs SQL and returns the raw Arrow IPC stream sent by the core. */
export async function runQuery(sql: string, maxRows: number): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>("run_query", { sql, maxRows })
}
