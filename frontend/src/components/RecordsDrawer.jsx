import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react'
import { extractApiError, fetchRecords } from '../services/api'
import { formatCurrencyValue } from '../utils/formatters'

export default function RecordsDrawer({
  isOpen,
  title,
  queryParams,
  currencyInfo,
  onClose,
}) {
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    setPage(1)
  }, [queryParams])

  const load = useCallback(async () => {
    if (!isOpen || !queryParams?.dataset_id) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetchRecords({ ...queryParams, page, page_size: 20 })
      setData(res)
    } catch (err) {
      setError(extractApiError(err).message)
    } finally {
      setLoading(false)
    }
  }, [isOpen, queryParams, page])

  useEffect(() => {
    load()
  }, [load])

  if (!isOpen) return null

  const records = data?.records || []

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {title || 'Matching Records'}
            </h2>
            {data && (
              <p className="text-xs text-slate-500 tabular-nums">
                {data.total_matching.toLocaleString()} matching valid record(s)
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close records drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-xs text-slate-500">
              <Loader2 className="mb-2 h-6 w-6 animate-spin text-indigo-600" />
              <span>Loading matching records...</span>
            </div>
          ) : error ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
              {error}
            </div>
          ) : records.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No records found for this selection.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Date</th>
                    {records[0].order_id !== undefined && (
                      <th className="px-3 py-2.5 font-semibold">Order ID</th>
                    )}
                    {records[0].customer_id !== undefined && (
                      <th className="px-3 py-2.5 font-semibold">Customer</th>
                    )}
                    {records[0].product !== undefined && (
                      <th className="px-3 py-2.5 font-semibold">Product</th>
                    )}
                    {records[0].quantity !== undefined && (
                      <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                    )}
                    <th className="px-3 py-2.5 text-right font-semibold">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {records.map((rec, idx) => (
                    <tr key={idx} className="text-slate-700">
                      <td className="whitespace-nowrap px-3 py-2 font-mono">
                        {rec.date}
                      </td>
                      {rec.order_id !== undefined && (
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-600">
                          {rec.order_id}
                        </td>
                      )}
                      {rec.customer_id !== undefined && (
                        <td className="whitespace-nowrap px-3 py-2 font-mono">
                          {rec.customer_id}
                        </td>
                      )}
                      {rec.product !== undefined && (
                        <td className="max-w-[180px] truncate px-3 py-2">
                          {rec.product}
                        </td>
                      )}
                      {rec.quantity !== undefined && (
                        <td className="px-3 py-2 text-right tabular-nums">
                          {rec.quantity}
                        </td>
                      )}
                      <td className="whitespace-nowrap px-3 py-2 text-right font-medium text-slate-900 tabular-nums">
                        {formatCurrencyValue(rec.revenue, currencyInfo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination Footer */}
        {data && data.total_pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3 text-xs text-slate-600">
            <span>
              Page {data.page} of {data.total_pages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                disabled={page >= data.total_pages || loading}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
