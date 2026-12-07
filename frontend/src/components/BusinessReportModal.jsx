import { useEffect } from 'react'
import { Download, Printer, X } from 'lucide-react'
import { formatCurrencyValue } from '../utils/formatters'
import { downloadCsv } from '../utils/csvExport'

export default function BusinessReportModal({
  isOpen,
  summary,
  data,
  onClose,
}) {
  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  if (!isOpen || !summary || !data) return null

  const currencyInfo = summary.currency_info
  const kpis = data.dashboard?.kpis
  const periods = data.dashboard?.periods
  const monthly = data.sales?.monthly_revenue || []
  const topProducts = (data.sales?.best_selling_products || []).slice(0, 5)
  const customers = data.customers
  const forecast = data.forecast
  const insights = data.insights?.insights || []

  const totalEstimated30d = (forecast?.forecast || []).reduce(
    (acc, item) => acc + (item.predicted_revenue || 0),
    0
  )

  const handleDownloadSummaryCsv = () => {
    const rows = [
      { section: 'Executive Summary', metric: 'Dataset', value: summary.filename },
      {
        section: 'Executive Summary',
        metric: 'Date Range',
        value: `${summary.date_range.start} to ${summary.date_range.end}`,
      },
      {
        section: 'Executive Summary',
        metric: 'Currency',
        value: currencyInfo?.label || 'Unspecified',
      },
      {
        section: 'KPIs',
        metric: 'Total Revenue',
        value: formatCurrencyValue(kpis?.total_revenue ?? 0, currencyInfo),
      },
      {
        section: 'KPIs',
        metric: 'Total Orders / Records',
        value: kpis?.total_orders ?? 0,
      },
      {
        section: 'KPIs',
        metric: 'Average Order Value',
        value: formatCurrencyValue(kpis?.average_order_value ?? 0, currencyInfo),
      },
      ...insights.map((ins) => ({
        section: 'Business Insight',
        metric: ins.title,
        value: ins.description,
      })),
    ]
    downloadCsv(
      'insighthub_business_report.csv',
      [
        { key: 'section', label: 'Section' },
        { key: 'metric', label: 'Metric / Title' },
        { key: 'value', label: 'Value / Summary' },
      ],
      rows
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="Business report"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl print:max-h-none print:border-0 print:shadow-none">
        {/* Toolbar (hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 print:hidden">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Executive Business Report
            </h2>
            <p className="text-xs text-slate-500">
              {summary.filename} · {periods?.current?.start} to{' '}
              {periods?.current?.end}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSummaryCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close report"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Report Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6 text-xs text-slate-700 print:overflow-visible">
          <div className="border-b border-slate-200 pb-4">
            <h1 className="text-lg font-bold text-slate-900">
              InsightHub Business Report
            </h1>
            <p className="mt-1 text-slate-500">
              Dataset: <strong>{summary.filename}</strong> · Active Period:{' '}
              <strong>{periods?.current?.start}</strong> to{' '}
              <strong>{periods?.current?.end}</strong> · Currency:{' '}
              <strong>{currencyInfo?.label || 'Unspecified'}</strong>
            </p>
          </div>

          {/* KPIs & Period Comparison */}
          <div>
            <h3 className="mb-2.5 text-sm font-semibold text-slate-900">
              Revenue & Order KPIs
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-slate-500">Total Revenue</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {formatCurrencyValue(kpis?.total_revenue ?? 0, currencyInfo)}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-slate-500">Total Orders</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {(kpis?.total_orders ?? 0).toLocaleString()}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-slate-500">Avg. Order Value</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {formatCurrencyValue(
                    kpis?.average_order_value ?? 0,
                    currencyInfo
                  )}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-slate-500">Period Comparison</p>
                <p className="mt-1 text-base font-semibold text-slate-900">
                  {kpis?.has_previous_data &&
                  typeof kpis.revenue_growth_pct === 'number'
                    ? `${kpis.revenue_growth_pct > 0 ? '+' : ''}${kpis.revenue_growth_pct}%`
                    : 'No prior data'}
                </p>
              </div>
            </div>
          </div>

          {/* Sales Trends & Top Products */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                Monthly Sales Trends (Recent)
              </h3>
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-1.5">Month</th>
                    <th className="pb-1.5 text-right">Orders</th>
                    <th className="pb-1.5 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthly.slice(-6).map((m) => (
                    <tr key={m.month}>
                      <td className="py-1.5 font-mono">{m.month}</td>
                      <td className="py-1.5 text-right">{m.orders}</td>
                      <td className="py-1.5 text-right font-medium">
                        {formatCurrencyValue(m.revenue, currencyInfo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-slate-900">
                Top Products
              </h3>
              {topProducts.length > 0 ? (
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-1.5">Product</th>
                      <th className="pb-1.5 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topProducts.map((p) => (
                      <tr key={p.product}>
                        <td className="py-1.5">{p.product}</td>
                        <td className="py-1.5 text-right font-medium">
                          {formatCurrencyValue(p.revenue, currencyInfo)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-slate-500">Product column not mapped.</p>
              )}
            </div>
          </div>

          {/* Customer Insights */}
          <div>
            <h3 className="mb-1.5 text-sm font-semibold text-slate-900">
              Customer Insights
            </h3>
            {customers?.available ? (
              <p>
                Total Customers:{' '}
                <strong>{customers.summary.total_customers}</strong> (New:{' '}
                <strong>{customers.summary.new_customers}</strong>, Returning:{' '}
                <strong>{customers.summary.returning_customers}</strong>, Avg.
                Frequency:{' '}
                <strong>{customers.summary.average_purchase_frequency}</strong>{' '}
                orders).
              </p>
            ) : (
              <p className="text-slate-500">
                Customer Analytics unavailable (no Customer ID column mapped).
              </p>
            )}
          </div>

          {/* Forecast & Limitations */}
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              30-Day Sales Forecast (Estimated)
            </h3>
            {forecast?.status === 'ok' ? (
              <p className="mt-1">
                Projected 30-day cumulative revenue estimate:{' '}
                <strong>
                  {formatCurrencyValue(totalEstimated30d, currencyInfo)}
                </strong>
                .
              </p>
            ) : (
              <p className="mt-1">{forecast?.message}</p>
            )}
            <p className="mt-1.5 text-[11px] text-slate-600">
              <strong>Limitations:</strong> {forecast?.disclaimer}
            </p>
          </div>

          {/* Key Business Insights */}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">
              Key Business Insights
            </h3>
            <ul className="list-disc space-y-1 pl-4">
              {insights.map((ins) => (
                <li key={ins.id}>
                  <strong>{ins.title}:</strong> {ins.description}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
