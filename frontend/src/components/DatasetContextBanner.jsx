import { FileText, Info } from 'lucide-react'

export default function DatasetContextBanner({ summary, onOpenReport }) {
  if (!summary) return null

  const countLabel =
    summary.capabilities?.has_order_id === false ? 'valid records' : 'valid orders'
  const currencyLabel = summary.currency_info?.label || 'Unspecified'
  const cancelledCount = summary.excluded_cancelled_count ?? 0

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 px-4 py-2.5 text-xs text-slate-700">
      <div className="flex items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-indigo-600" />
        <span>
          Showing{' '}
          <strong className="font-semibold text-slate-900 tabular-nums">
            {summary.active_orders.toLocaleString()}
          </strong>{' '}
          {countLabel} from{' '}
          <strong className="font-semibold text-slate-900">
            {summary.date_range.start}
          </strong>{' '}
          to{' '}
          <strong className="font-semibold text-slate-900">
            {summary.date_range.end}
          </strong>
          {cancelledCount > 0 && (
            <>
              {' '}
              ({cancelledCount.toLocaleString()} cancelled excluded from revenue)
            </>
          )}
          .
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span className="rounded-md bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-indigo-100">
          Currency: {currencyLabel}
        </span>

        {onOpenReport && (
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200 transition-colors hover:bg-indigo-100/60"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Business Report</span>
          </button>
        )}
      </div>
    </div>
  )
}
