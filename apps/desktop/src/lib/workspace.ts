/** One source stored in a workspace file (never contains secrets). */
export type WorkspaceSource = {
  readonly name: string
  readonly kind: string
  readonly location: string
}

/** Reproducible workspace: the sources and the query that produced a result. */
export type Workspace = {
  readonly version: 1
  readonly savedAt: string
  readonly sql: string
  readonly sources: readonly WorkspaceSource[]
}

export const WORKSPACE_VERSION = 1
const MAX_SOURCES = 200

type WorkspaceInput = {
  readonly sql: string
  readonly sources: readonly WorkspaceSource[]
  readonly savedAt?: string
}

/** Builds a workspace file from the current session. */
export function createWorkspace(input: WorkspaceInput): Workspace {
  const seen = new Set<string>()
  const sources: WorkspaceSource[] = []

  for (const source of input.sources) {
    const key = `${source.name}\u0000${source.location}`
    if (seen.has(key)) continue
    seen.add(key)
    sources.push({ name: source.name, kind: source.kind, location: source.location })
    if (sources.length >= MAX_SOURCES) break
  }

  return {
    version: WORKSPACE_VERSION,
    savedAt: input.savedAt ?? new Date().toISOString(),
    sql: input.sql,
    sources,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function readSource(value: unknown): WorkspaceSource | null {
  if (!isRecord(value)) return null
  const { name, kind, location } = value
  if (typeof name !== "string" || name.trim() === "") return null
  if (typeof kind !== "string" || kind.trim() === "") return null
  if (typeof location !== "string" || location.trim() === "") return null

  return { name: name.trim(), kind: kind.trim(), location: location.trim() }
}

/** Validates an untrusted workspace file, or returns `null` when unusable. */
export function normalizeWorkspace(value: unknown): Workspace | null {
  if (!isRecord(value) || value["version"] !== WORKSPACE_VERSION) return null
  const sql = typeof value["sql"] === "string" ? value["sql"] : ""
  const sources = Array.isArray(value["sources"])
    ? value["sources"]
        .map(readSource)
        .filter((source): source is WorkspaceSource => source !== null)
    : []
  const savedAt = typeof value["savedAt"] === "string" ? value["savedAt"] : ""

  return { version: WORKSPACE_VERSION, savedAt, sql, sources: sources.slice(0, MAX_SOURCES) }
}

/** Stable file name for a saved workspace. */
export function workspaceFileName(date = new Date()): string {
  const stamp = date.toISOString().slice(0, 19).replaceAll(":", "-")

  return `carcaj-${stamp}.carcaj`
}
