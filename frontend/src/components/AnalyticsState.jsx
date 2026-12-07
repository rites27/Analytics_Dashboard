import {
  AlertCircle,
  Database,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  UploadCloud,
} from 'lucide-react'

export function AnalyticsLoading({ label = 'Loading analytics...' }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={label}>
      {/* KPI Skeletons */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded bg-slate-200" />
              <div className="h-9 w-9 rounded-lg bg-slate-100" />
            </div>
            <div className="mt-4 h-7 w-28 rounded bg-slate-200" />
            <div className="mt-2.5 h-3 w-36 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      {/* Chart Skeletons */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
          >
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="mt-1.5 h-3 w-56 rounded bg-slate-100" />
            <div className="mt-5 h-64 w-full rounded-lg bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-2 text-xs font-medium text-slate-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
        <span>{label}</span>
      </div>
    </div>
  )
}

export function AnalyticsError({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/80 p-8 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-100 text-rose-600">
        <AlertCircle className="h-5 w-5" />
      </div>
      <p className="mt-3 text-sm font-semibold text-rose-900">
        Failed to load analytics
      </p>
      <p className="mt-1 max-w-md text-xs text-rose-700">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 shadow-2xs transition-colors hover:bg-rose-100"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </button>
      )}
    </div>
  )
}

export function NoDatasetEmptyState({
  onLoadDemo,
  loadingDemo,
  onUploadClick,
}) {
  const steps = [
    {
      num: '1',
      title: 'Upload your sales file',
      desc: 'Use any CSV or Excel (.xlsx) export from Shopify, Tally, or your billing sheet.',
    },
    {
      num: '2',
      title: 'Confirm columns & dates',
      desc: 'We auto-detect your columns and ask you to confirm ambiguous dates before processing.',
    },
    {
      num: '3',
      title: 'Explore KPIs & insights',
      desc: 'Filter by date or category, view 30-day revenue estimates, and read plain-English insights.',
    },
  ]

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
          <UploadCloud className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">
          Welcome to InsightHub
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
          Turn your sales spreadsheets into clear revenue trends, customer
          analytics, and business insights in seconds — no database or setup
          required.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s.num}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-semibold text-white">
                {s.num}
              </span>
              <p className="mt-2 text-xs font-semibold text-slate-900">
                {s.title}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                {s.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {onUploadClick && (
            <button
              type="button"
              onClick={onUploadClick}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-slate-500" />
              <span>Upload CSV / Excel</span>
            </button>
          )}

          {onLoadDemo && (
            <button
              type="button"
              onClick={onLoadDemo}
              disabled={loadingDemo}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {loadingDemo ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Database className="h-4 w-4" />
              )}
              <span>Explore Sample Data</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
