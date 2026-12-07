import { CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react'

const FIELD_LABELS = {
  customer_id: 'Customer ID',
  category: 'Category',
  product: 'Product',
  order_id: 'Order ID',
  order_status: 'Order Status',
}

export default function DataQualitySummary({ dataQuality }) {
  if (!dataQuality) return null

  const {
    total_records = 0,
    valid_records = 0,
    cancelled_records = 0,
    invalid_records = 0,
    duplicate_order_ids = 0,
    unmapped_fields = [],
  } = dataQuality

  const stats = [
    { label: 'Total Records', value: total_records, tone: 'text-slate-900' },
    { label: 'Valid Records', value: valid_records, tone: 'text-emerald-700' },
    { label: 'Cancelled', value: cancelled_records, tone: 'text-amber-700' },
    { label: 'Invalid', value: invalid_records, tone: invalid_records > 0 ? 'text-rose-700' : 'text-slate-700' },
    { label: 'Duplicate IDs', value: duplicate_order_ids, tone: duplicate_order_ids > 0 ? 'text-amber-700' : 'text-slate-700' },
  ]

  return (
    <section
      aria-label="Data quality summary"
      className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h3 className="text-xs font-semibold text-slate-900">
            Data Quality Summary
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
          {stats.map((s) => (
            <div key={s.label} className="flex items-center gap-1.5">
              <span className="text-slate-500">{s.label}:</span>
              <span className={`font-semibold ${s.tone}`}>
                {Number(s.value).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>

      {unmapped_fields.length > 0 ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 text-[11px] text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>Unmapped optional fields:</span>
          {unmapped_fields.map((field) => (
            <span
              key={field}
              className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200"
            >
              {FIELD_LABELS[field] || field}
            </span>
          ))}
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>All core and optional analytics fields are mapped.</span>
        </div>
      )}
    </section>
  )
}
