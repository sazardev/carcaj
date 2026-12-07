import { relaunch } from "@tauri-apps/plugin-process"
import { check, type Update } from "@tauri-apps/plugin-updater"

import { isSeedMode } from "./core"

/** Looks for a new release; the web seed mode never updates. */
export async function checkForUpdate(): Promise<Update | null> {
  if (isSeedMode()) return null

  return check()
}

/** Downloads, installs and restarts into the new version. */
export async function installUpdate(update: Update): Promise<void> {
  await update.downloadAndInstall()
  await relaunch()
}
