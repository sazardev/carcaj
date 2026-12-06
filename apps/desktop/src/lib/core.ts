import { invoke } from "@tauri-apps/api/core"

/** Snapshot returned by the Tauri `core_info` command. */
export type CoreInfo = {
  readonly version: string
  readonly architecture: string
  readonly flavor: string
  readonly sources: number
}

/** Reads a small snapshot of the Rust core through the Tauri bridge. */
export async function readCoreInfo(): Promise<CoreInfo> {
  return invoke<CoreInfo>("core_info")
}
