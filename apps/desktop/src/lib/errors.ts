/** Normalizes errors coming from Tauri (which rejects with strings) or JS. */
export function errorMessage(reason: unknown): string {
  if (reason instanceof Error) return reason.message
  if (typeof reason === "string" && reason !== "") return reason

  return "Error inesperado"
}
