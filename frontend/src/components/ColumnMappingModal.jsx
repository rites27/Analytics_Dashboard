import { useEffect } from 'react'
import { AlertCircle, Calendar, Check, FileSpreadsheet, Loader2, X } from 'lucide-react'

export default function ColumnMappingModal({
  previewData,
  mapping,
  dateFormat,
  isInspectingDate,
  isChangingSheet,
  isSubmitting,
  submitError,
  onSheetChange,
  onMappingChange,
  onDateFormatChange,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!previewData || isSubmitting) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [previewData, isSubmitting, onCancel])

  if (!previewData) return null

  const {
    filename,
    available_sheets: availableSheets = [],
    selected_sheet: selectedSheet,
    source_columns: sourceColumns = [],
    sample_rows: sampleRows = [],
    field_specs: fieldSpecs = [],
    date_inspection: dateInspection,
  } = previewData

  const usedSources = new Set(
    Object.values(mapping).filter((val) => Boolean(val))
  )

  const hasDate = Boolean(mapping.date)
  const hasRevenueOrCalc =
    Boolean(mapping.revenue) ||
    (Boolean(mapping.quantity) && Boolean(mapping.unit_price))

  const needsDateConfirmation = Boolean(
    dateInspection?.is_ambiguous &&
      dateFormat !== 'DD/MM/YYYY' &&
      dateFormat !== 'MM/DD/YYYY'
  )

  const canSubmit =
    hasDate &&
    hasRevenueOrCalc &&
    !needsDateConfirmation &&
    !isInspectingDate &&
    !isChangingSheet &&
    !isSubmitting

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="column-mapping-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="column-mapping-title"
                className="text-base font-semibold text-slate-900"
              >
                Map Dataset Columns
              </h2>
              <p className="text-xs text-slate-500">
                {filename}
                {selectedSheet && (
                  <>
                    {' · '}
                    <span className="font-medium text-slate-700">
                      Sheet: {selectedSheet}
                    </span>
                    {availableSheets.length > 1 &&
                      ` (first of ${availableSheets.length} sheets)`}
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Close mapping modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Excel Sheet Selector (when workbook has multiple sheets) */}
          {availableSheets.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 px-4 py-3">
              <div>
                <label
                  htmlFor="excel-sheet-select"
                  className="text-xs font-semibold text-slate-900"
                >
                  Excel Sheet
                </label>
                <p className="text-[11px] text-slate-500">
                  This workbook has {availableSheets.length} sheets. Choose which
                  sheet to analyze.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {isChangingSheet && (
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                )}
                <select
                  id="excel-sheet-select"
                  value={selectedSheet || availableSheets[0]}
                  onChange={(e) => onSheetChange?.(e.target.value)}
                  disabled={isChangingSheet || isSubmitting}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  {availableSheets.map((sheet) => (
                    <option key={sheet} value={sheet}>
                      {sheet}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Column Mapping Grid */}
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Column Mapping
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {fieldSpecs.map((spec) => {
                const currentVal = mapping[spec.field] || ''
                const isReqBadge =
                  spec.required || spec.group === 'revenue_or_calc'
                return (
                  <div
                    key={spec.field}
                    className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`map-${spec.field}`}
                        className="text-xs font-semibold text-slate-800"
                      >
                        {spec.label}
                      </label>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          spec.required
                            ? 'bg-indigo-100 text-indigo-700'
                            : isReqBadge
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {spec.required
                          ? 'Required'
                          : isReqBadge
                            ? 'Rev / Calc'
                            : 'Optional'}
                      </span>
                    </div>

                    <select
                      id={`map-${spec.field}`}
                      value={currentVal}
                      onChange={(e) =>
                        onMappingChange(spec.field, e.target.value || null)
                      }
                      disabled={isSubmitting}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                    >
                      <option value="">-- Not in dataset --</option>
                      {sourceColumns.map((col) => {
                        const takenElsewhere =
                          usedSources.has(col) && currentVal !== col
                        return (
                          <option
                            key={col}
                            value={col}
                            disabled={takenElsewhere}
                          >
                            {col}
                            {takenElsewhere ? ' (already mapped)' : ''}
                          </option>
                        )
                      })}
                    </select>
                  </div>
                )
              })}
            </div>

            {!hasRevenueOrCalc && (
              <p className="mt-2.5 text-xs font-medium text-amber-700">
                Map <strong>Revenue / Total</strong>, or map both{' '}
                <strong>Quantity</strong> and <strong>Unit Price</strong> so
                revenue can be calculated.
              </p>
            )}
          </div>

          {/* Date Format Inspection & Parsed Preview */}
          {hasDate && dateInspection && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-indigo-600" />
                  <span className="text-xs font-semibold text-slate-900">
                    Date Format Check ({dateInspection.date_column})
                  </span>
                  {isInspectingDate && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                  )}
                </div>

                {dateInspection.is_ambiguous ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-amber-700">
                      Confirm format:
                    </span>
                    {['DD/MM/YYYY', 'MM/DD/YYYY'].map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => onDateFormatChange(fmt)}
                        disabled={isInspectingDate || isSubmitting}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                          dateFormat === fmt
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                    Detected: {dateInspection.detected_format}
                  </span>
                )}
              </div>

              {needsDateConfirmation && (
                <p className="mt-2 text-xs text-amber-800">
                  Dates such as{' '}
                  <code className="font-mono font-semibold">
                    {dateInspection.parsed_preview?.[0]?.raw}
                  </code>{' '}
                  are ambiguous. Please select <strong>DD/MM/YYYY</strong> or{' '}
                  <strong>MM/DD/YYYY</strong> to verify parsed dates below.
                </p>
              )}

              {dateInspection.parsed_preview?.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="pb-1.5 font-medium">Raw Value</th>
                        {needsDateConfirmation ? (
                          <>
                            <th className="pb-1.5 font-medium">If DD/MM/YYYY</th>
                            <th className="pb-1.5 font-medium">If MM/DD/YYYY</th>
                          </>
                        ) : (
                          <th className="pb-1.5 font-medium">Parsed Date</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70">
                      {dateInspection.parsed_preview.map((item, idx) => (
                        <tr key={idx} className="text-slate-700">
                          <td className="py-1.5 font-mono">{item.raw}</td>
                          {needsDateConfirmation ? (
                            <>
                              <td className="py-1.5 font-mono text-slate-600">
                                {item.dd_mm_yyyy || 'Invalid'}
                              </td>
                              <td className="py-1.5 font-mono text-slate-600">
                                {item.mm_dd_yyyy || 'Invalid'}
                              </td>
                            </>
                          ) : (
                            <td className="py-1.5 font-mono font-medium text-emerald-700">
                              {item.parsed || 'Invalid'}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* 5-row Data Preview */}
          {sampleRows.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Sample Rows Preview ({sampleRows.length} rows)
              </p>
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      {sourceColumns.map((col) => (
                        <th
                          key={col}
                          className="whitespace-nowrap border-b border-slate-200 px-3 py-2 font-semibold"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {sampleRows.map((row, idx) => (
                      <tr key={idx} className="text-slate-700">
                        {sourceColumns.map((col) => (
                          <td
                            key={col}
                            className="max-w-[180px] truncate whitespace-nowrap px-3 py-2"
                          >
                            {row[col] === null || row[col] === undefined
                              ? '—'
                              : String(row[col])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Submission Validation Errors */}
          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <div className="space-y-1">
                  <p className="font-semibold">{submitError.message}</p>
                  {submitError.errors?.length > 0 && (
                    <ul className="list-disc space-y-0.5 pl-4 text-rose-800">
                      {submitError.errors.map((errMsg, idx) => (
                        <li key={idx}>{errMsg}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            <span>{isSubmitting ? 'Processing...' : 'Confirm & Analyze'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
