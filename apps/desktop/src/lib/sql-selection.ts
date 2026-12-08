/** SQL that will actually run: the selection when there is one, else everything. */
export function effectiveSql(sql: string, selection: string | null): string {
  const selected = selection?.trim() ?? ""

  return selected === "" ? sql : selected
}

/** True when a selection will run instead of the whole editor text. */
export function runsSelection(selection: string | null): boolean {
  return (selection?.trim() ?? "") !== ""
}
