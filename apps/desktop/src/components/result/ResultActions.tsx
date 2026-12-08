import { EXPORT_FORMATS, type ExportFormat } from "../../lib/export"
import { type GridSelection, selectionSize } from "../../lib/grid-selection"
import { useTranslation } from "../../lib/use-translation"

type Props = {
  readonly selection: GridSelection | null
  readonly format: ExportFormat
  readonly notice: string | null
  readonly onFormatChange: (format: ExportFormat) => void
  readonly onCopy: (target: GridSelection | null, format: ExportFormat) => void
  readonly onDownload: (target: GridSelection | null, format: ExportFormat) => void
  readonly onSelectAll: () => void
  readonly onClear: () => void
}

/** Copy/export toolbar for the result grid. */
export function ResultActions({
  selection,
  format,
  notice,
  onFormatChange,
  onCopy,
  onDownload,
  onSelectAll,
  onClear,
}: Props) {
  const { t } = useTranslation()
  const size = selection === null ? { rows: 0, cols: 0 } : selectionSize(selection)
  const copyable = EXPORT_FORMATS.find((entry) => entry.value === format)?.copyable ?? false

  return (
    <div className="result-actions">
      <span className="selection-summary">
        {selection === null
          ? t("result.noSelection")
          : t("result.selection", { rows: size.rows, cols: size.cols })}
      </span>
      <label className="export-field">
        <span>{t("result.format")}</span>
        <select
          value={format}
          onChange={(event) => {
            const next = EXPORT_FORMATS.find((entry) => entry.value === event.target.value)
            if (next) onFormatChange(next.value)
          }}
        >
          {EXPORT_FORMATS.map((entry) => (
            <option key={entry.value} value={entry.value}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="button small"
        onClick={() => {
          onCopy(selection, format)
        }}
        disabled={!copyable}
      >
        {t("result.copy")}
      </button>
      <button
        type="button"
        className="button small"
        onClick={() => {
          onDownload(selection, format)
        }}
      >
        {t("result.download")}
      </button>
      <button type="button" className="button ghost small" onClick={onSelectAll}>
        {t("result.all")}
      </button>
      <button type="button" className="button ghost small" onClick={onClear}>
        {t("result.clearSelection")}
      </button>
      {notice !== null ? (
        <span className="notice" role="status">
          {notice}
        </span>
      ) : null}
    </div>
  )
}
