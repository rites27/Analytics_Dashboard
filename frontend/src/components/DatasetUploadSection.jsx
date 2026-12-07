import { useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  UploadCloud,
} from 'lucide-react'
import {
  extractApiError,
  loadDemoDataset,
  previewUpload,
  uploadDataset,
} from '../services/api'
import ColumnMappingModal from './ColumnMappingModal'

const ALLOWED_EXTENSIONS = ['.csv', '.xlsx']

function isAllowedFile(filename) {
  const lower = (filename || '').toLowerCase()
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
}

export default function DatasetUploadSection({
  activeDataset,
  onDatasetLoaded,
  onResetDashboard,
}) {
  const fileInputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [status, setStatus] = useState('idle') // idle | loading | success | error
  const [errorState, setErrorState] = useState(null)

  // Two-step preview & mapping state (always tied to pendingFile)
  const [pendingFile, setPendingFile] = useState(null)
  const [previewData, setPreviewData] = useState(null)
  const [columnMapping, setColumnMapping] = useState({})
  const [dateFormat, setDateFormat] = useState(null)
  const [isInspectingDate, setIsInspectingDate] = useState(false)
  const [isChangingSheet, setIsChangingSheet] = useState(false)
  const [isSubmittingMapping, setIsSubmittingMapping] = useState(false)
  const [mappingError, setMappingError] = useState(null)

  const clearPendingState = () => {
    setPendingFile(null)
    setPreviewData(null)
    setColumnMapping({})
    setDateFormat(null)
    setIsInspectingDate(false)
    setIsChangingSheet(false)
    setIsSubmittingMapping(false)
    setMappingError(null)
  }

  const startFilePreview = async (file) => {
    if (!file) return
    clearPendingState()
    setErrorState(null)

    if (!isAllowedFile(file.name)) {
      setStatus('error')
      setErrorState({
        message: `Unsupported file "${file.name}". Use .csv or .xlsx.`,
        errors: [],
      })
      return
    }

    setStatus('loading')
    setIsLoading(true)
    try {
      const preview = await previewUpload(file)
      setPendingFile(file)
      setPreviewData(preview)
      setColumnMapping(preview.suggested_mapping || {})
      const detected = preview.date_inspection?.selected_format || null
      setDateFormat(detected)
      setStatus('idle')
    } catch (err) {
      clearPendingState()
      setStatus('error')
      setErrorState(extractApiError(err))
    } finally {
      setIsLoading(false)
    }
  }

  const reinspectDate = async (file, sheetName, dateColumn, nextDateFormat) => {
    if (!file) return
    setIsInspectingDate(true)
    setMappingError(null)
    try {
      const updated = await previewUpload(file, {
        sheetName,
        dateColumn,
        dateFormat: nextDateFormat,
      })
      setPreviewData((prev) =>
        prev
          ? {
              ...prev,
              date_inspection: updated.date_inspection,
            }
          : updated
      )
    } catch (err) {
      setMappingError(extractApiError(err))
    } finally {
      setIsInspectingDate(false)
    }
  }

  const handleMappingChange = (field, sourceCol) => {
    setMappingError(null)
    const nextMapping = {
      ...columnMapping,
      [field]: sourceCol || null,
    }
    setColumnMapping(nextMapping)

    if (field === 'date' && pendingFile) {
      setDateFormat(null)
      if (sourceCol) {
        reinspectDate(
          pendingFile,
          previewData?.selected_sheet || null,
          sourceCol,
          null
        )
      } else {
        setPreviewData((prev) =>
          prev ? { ...prev, date_inspection: null } : prev
        )
      }
    }
  }

  const handleDateFormatChange = (nextFmt) => {
    setDateFormat(nextFmt)
    setMappingError(null)
    if (pendingFile && columnMapping.date) {
      reinspectDate(
        pendingFile,
        previewData?.selected_sheet || null,
        columnMapping.date,
        nextFmt
      )
    }
  }

  const handleSheetChange = async (nextSheet) => {
    if (!pendingFile || !nextSheet) return
    setIsChangingSheet(true)
    setMappingError(null)
    try {
      const updated = await previewUpload(pendingFile, { sheetName: nextSheet })
      setPreviewData(updated)
      setColumnMapping(updated.suggested_mapping || {})
      setDateFormat(updated.date_inspection?.selected_format || null)
    } catch (err) {
      setMappingError(extractApiError(err))
    } finally {
      setIsChangingSheet(false)
    }
  }

  const handleConfirmMapping = async () => {
    if (!pendingFile) return
    setIsSubmittingMapping(true)
    setMappingError(null)
    try {
      const result = await uploadDataset(pendingFile, {
        columnMapping,
        dateFormat,
        sheetName: previewData?.selected_sheet || null,
      })
      onDatasetLoaded(result)
      clearPendingState()
      setStatus('success')
    } catch (err) {
      setMappingError(extractApiError(err))
    } finally {
      setIsSubmittingMapping(false)
    }
  }

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0]
    if (file) startFilePreview(file)
    event.target.value = ''
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    if (!isLoading) setIsDragging(true)
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setIsDragging(false)
    if (isLoading) return
    const file = event.dataTransfer.files?.[0]
    if (file) startFilePreview(file)
  }

  const handleExploreSampleData = async () => {
    if (
      activeDataset &&
      !activeDataset.isDemo &&
      !window.confirm(
        'Replace your currently uploaded dataset with the sample dataset?'
      )
    ) {
      return
    }
    clearPendingState()
    setErrorState(null)
    setStatus('loading')
    setIsLoading(true)
    try {
      const result = await loadDemoDataset()
      onDatasetLoaded(result, true)
      setStatus('success')
    } catch (err) {
      setStatus('error')
      setErrorState(extractApiError(err))
    } finally {
      setIsLoading(false)
    }
  }

  const hasDataset = Boolean(activeDataset?.summary)
  const summary = activeDataset?.summary
  const countLabel =
    summary?.capabilities?.has_order_id === false ? 'records' : 'orders'

  return (
    <>
      <section
        aria-label="Dataset source"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border bg-white px-4 py-3.5 shadow-xs transition-colors sm:px-5 ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/40'
            : 'border-slate-200'
        }`}
      >
        <input
          id="dataset-file-input"
          name="datasetFile"
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx"
          onChange={handleFileInputChange}
          disabled={isLoading}
          className="hidden"
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Left: Status or Upload prompt */}
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                isLoading
                  ? 'bg-slate-100 text-indigo-600'
                  : hasDataset
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-indigo-50 text-indigo-600'
              }`}
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : hasDataset ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <UploadCloud className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0">
              {isLoading ? (
                <>
                  <p className="text-sm font-medium text-slate-900">
                    Inspecting dataset...
                  </p>
                  <p className="text-xs text-slate-500">
                    Detecting columns and previewing rows
                  </p>
                </>
              ) : hasDataset ? (
                <>
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {summary.filename}
                    </p>
                    {summary.selected_sheet && (
                      <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        Sheet: {summary.selected_sheet}
                      </span>
                    )}
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                      Active
                    </span>
                  </div>
                  <p className="truncate text-xs text-slate-500 tabular-nums">
                    {summary.active_orders.toLocaleString()} {countLabel} ·{' '}
                    {summary.date_range.start} to {summary.date_range.end}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-slate-900">
                    Drop any CSV or XLSX sales file here, or browse
                  </p>
                  <p className="text-xs text-slate-500">
                    Flexible column mapping · Max 10 MB · Temporary in-memory processing
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Right: Compact Action Buttons */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              id="upload-file-trigger"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500" />
              <span>{hasDataset ? 'Upload Another File' : 'Upload File'}</span>
            </button>

            <button
              type="button"
              onClick={handleExploreSampleData}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Load Sample Dataset</span>
            </button>

            {hasDataset && onResetDashboard && (
              <button
                type="button"
                onClick={onResetDashboard}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
                <span>Reset Dashboard</span>
              </button>
            )}
          </div>
        </div>

        {/* Preview/Validation errors */}
        {status === 'error' && errorState && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div className="space-y-1">
                <p className="font-semibold">{errorState.message}</p>
                {errorState.errors?.length > 0 && (
                  <ul className="list-disc space-y-0.5 pl-4 text-rose-800">
                    {errorState.errors.map((errMsg, index) => (
                      <li key={index}>{errMsg}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      <ColumnMappingModal
        previewData={previewData}
        mapping={columnMapping}
        dateFormat={dateFormat}
        isInspectingDate={isInspectingDate}
        isChangingSheet={isChangingSheet}
        isSubmitting={isSubmittingMapping}
        submitError={mappingError}
        onSheetChange={handleSheetChange}
        onMappingChange={handleMappingChange}
        onDateFormatChange={handleDateFormatChange}
        onConfirm={handleConfirmMapping}
        onCancel={() => {
          clearPendingState()
          setStatus('idle')
        }}
      />
    </>
  )
}
