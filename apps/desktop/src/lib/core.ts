import { invoke } from "@tauri-apps/api/core"

import {
  seedAddSource,
  seedCoreInfo,
  seedQueryIpc,
  seedQueryTable,
  seedRemoveSource,
  seedSearch,
  seedSources,
  seedVolumes,
} from "./seed"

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

/** A mounted volume: external disk, USB media or network share. */
export type Volume = {
  readonly id: string
  readonly label: string | null
  readonly mountPoint: string
  readonly kind: string
  readonly readOnly: boolean
  readonly totalBytes: number
  readonly availableBytes: number
  readonly fileSystem: string | null
}

/**
 * True when the UI runs without the Tauri core (browser preview).
 *
 * The desktop app always injects `window.__TAURI_INTERNALS__`; without it the
 * app falls back to in-memory seed data so the whole UI can be reviewed.
 */
export function isSeedMode(): boolean {
  return typeof window !== "undefined" && !("__TAURI_INTERNALS__" in window)
}

export async function readCoreInfo(): Promise<CoreInfo> {
  if (isSeedMode()) return seedCoreInfo()

  return invoke<CoreInfo>("core_info")
}

export async function listSources(): Promise<Source[]> {
  if (isSeedMode()) return seedSources()

  return invoke<Source[]>("list_sources")
}

export async function addSource(source: NewSource): Promise<Source> {
  if (isSeedMode()) return seedAddSource(source)

  return invoke<Source>("add_source", { ...source })
}

export async function removeSource(id: string): Promise<boolean> {
  if (isSeedMode()) return seedRemoveSource(id)

  return invoke<boolean>("remove_source", { id })
}

export async function searchSources(text: string, limit = 20): Promise<SearchHit[]> {
  if (isSeedMode()) return seedSearch(text, limit)

  return invoke<SearchHit[]>("search_sources", { text, limit })
}

/** Lists mounted volumes so the user can point a source at a disk or USB stick. */
export async function listVolumes(): Promise<Volume[]> {
  if (isSeedMode()) return seedVolumes()

  return invoke<Volume[]>("list_volumes")
}

/** Runs SQL and returns the raw Arrow IPC stream sent by the core. */
export async function runQuery(sql: string, maxRows: number, offset = 0): Promise<ArrayBuffer> {
  if (isSeedMode()) return seedQueryIpc()

  return invoke<ArrayBuffer>("run_query", { sql, maxRows, offset })
}

/** Interrupts the query currently running, when the engine supports it. */
export async function cancelQuery(): Promise<void> {
  if (isSeedMode()) return

  await invoke("cancel_query")
}

/** One column exposed by a source table. */
export type ColumnSchema = {
  readonly name: string
  readonly dataType: string
}

/** One table exposed by a source. */
export type TableSchema = {
  readonly name: string
  readonly columns: readonly ColumnSchema[]
}

/** Describes the tables and columns a registered source exposes. */
export async function describeSource(id: string): Promise<TableSchema[]> {
  if (isSeedMode()) {
    return id === "seed-ventas"
      ? [
          {
            name: "ventas",
            columns: seedQueryTable().columns.map((column) => ({
              name: column.name,
              dataType: column.type,
            })),
          },
        ]
      : []
  }

  return invoke<TableSchema[]>("describe_source", { id })
}

/** Checks a location before registering it, returning the tables it exposes. */
export async function testSource(input: NewSource): Promise<TableSchema[]> {
  if (isSeedMode()) {
    if (input.location.includes("://")) {
      throw new Error("En el modo demo solo se pueden probar archivos locales")
    }

    return [
      {
        name: input.name.trim() || "prueba",
        columns: seedQueryTable().columns.map((column) => ({
          name: column.name,
          dataType: column.type,
        })),
      },
    ]
  }

  return invoke<TableSchema[]>("test_source", { ...input })
}
