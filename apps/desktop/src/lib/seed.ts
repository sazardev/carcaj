import { tableFromArrays, tableToIPC } from "apache-arrow"

import { decodeQuery, type QueryTable } from "./arrow"
import type { CoreInfo, NewSource, SearchHit, Source, Volume } from "./core"

export const SEED_SQL =
  "SELECT region, canal, categoria, fecha, ventas, margen, unidades, ticket, descuento FROM ventas;"

let sources: Source[] = [
  {
    id: "seed-ventas",
    name: "ventas",
    kind: "local_file",
    location: "/data/ventas.parquet",
  },
  {
    id: "seed-clientes",
    name: "clientes",
    kind: "relational_database",
    location: "postgres://localhost/clientes",
  },
  {
    id: "seed-eventos",
    name: "eventos-s3",
    kind: "object_storage",
    location: "s3://carcaj/eventos/",
  },
  {
    id: "seed-lake",
    name: "iceberg-prod",
    kind: "lakehouse",
    location: "iceberg://warehouse/prod",
  },
  {
    id: "seed-soporte",
    name: "soporte.csv",
    kind: "local_file",
    location: "/data/soporte.csv",
  },
]

let nextId = 1

export function seedCoreInfo(): CoreInfo {
  return {
    version: "0.1.0",
    architecture: "clean architecture · ports and adapters",
    flavor: "seed",
    sources: sources.length,
  }
}

export function seedSources(): Source[] {
  return sources.map((source) => ({ ...source }))
}

export function seedSearch(text: string, limit: number): SearchHit[] {
  const needle = text.trim().toLowerCase()
  if (needle === "") return []

  return sources
    .filter((source) =>
      `${source.name} ${source.location} ${source.kind}`.toLowerCase().includes(needle),
    )
    .slice(0, limit)
    .map((source) => ({
      sourceId: source.id,
      title: source.name,
      snippet: source.location,
      score: 1,
    }))
}

export function seedAddSource(input: NewSource): Source {
  const source: Source = { id: `seed-new-${nextId}`, ...input }
  nextId += 1
  sources = [...sources, source]

  return source
}

export function seedRemoveSource(id: string): boolean {
  const next = sources.filter((source) => source.id !== id)
  const removed = next.length !== sources.length
  sources = next

  return removed
}

export function seedVolumes(): Volume[] {
  return [
    {
      id: "seed-volume-system",
      label: "Sistema",
      mountPoint: "/",
      kind: "fixed",
      readOnly: false,
      totalBytes: 512_000_000_000,
      availableBytes: 188_000_000_000,
      fileSystem: "btrfs",
    },
    {
      id: "seed-volume-usb",
      label: "USB-DATA",
      mountPoint: "/media/demo/USB-DATA",
      kind: "removable",
      readOnly: false,
      totalBytes: 64_000_000_000,
      availableBytes: 21_000_000_000,
      fileSystem: "exfat",
    },
    {
      id: "seed-volume-backup",
      label: "Backup",
      mountPoint: "/mnt/backup",
      kind: "network",
      readOnly: true,
      totalBytes: 2_000_000_000_000,
      availableBytes: 640_000_000_000,
      fileSystem: "cifs",
    },
  ]
}

function cycle(values: readonly string[], index: number): string {
  return values[index % values.length] ?? ""
}

function seedIpcBytes(): Uint8Array {
  const rows = 48
  const regions = ["Norte", "Sur", "Este", "Oeste", "Centro"]
  const canales = ["Online", "Tienda", "Partner"]
  const categorias = ["Hardware", "Software", "Servicios", "Formación"]

  const table = tableFromArrays({
    region: Array.from({ length: rows }, (_, index) => cycle(regions, index)),
    canal: Array.from({ length: rows }, (_, index) => cycle(canales, index)),
    categoria: Array.from({ length: rows }, (_, index) => cycle(categorias, index * 2)),
    fecha: Array.from({ length: rows }, (_, index) =>
      new Date(Date.UTC(2026, 0, 5) + index * 7 * 86_400_000).toISOString().slice(0, 10),
    ),
    ventas: Int32Array.from({ length: rows }, (_, index) => 120 + ((index * 37) % 480)),
    margen: Float64Array.from({ length: rows }, (_, index) =>
      Number((((index * 13) % 90) / 10 + 2).toFixed(1)),
    ),
    unidades: Int32Array.from({ length: rows }, (_, index) => 1 + ((index * 7) % 40)),
    ticket: Float64Array.from({ length: rows }, (_, index) =>
      Number((25 + ((index * 11) % 200) / 10).toFixed(1)),
    ),
    descuento: Array.from({ length: rows }, (_, index) =>
      index % 5 === 0 ? null : (index % 7) * 2,
    ),
  })

  table.schema.metadata.set("carcaj.contract_version", "1")
  table.schema.metadata.set("carcaj.row_count", String(table.numRows))
  table.schema.metadata.set("carcaj.truncated", "false")

  return tableToIPC(table, "stream")
}

/** Sample Arrow IPC payload used when no Tauri backend is available. */
export function seedQueryIpc(): ArrayBuffer {
  const bytes = seedIpcBytes()

  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

/** Decoded sample result, used to fill the workspace on first paint. */
export function seedQueryTable(): QueryTable {
  return decodeQuery(seedIpcBytes())
}
