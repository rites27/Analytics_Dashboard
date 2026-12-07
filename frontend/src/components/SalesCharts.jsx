import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { Download } from 'lucide-react'
import InfoTooltip from './InfoTooltip'
import { formatCurrencyValue } from '../utils/formatters'
import { downloadCsv } from '../utils/csvExport'

function formatAxisNumber(value, symbol) {
  const prefix = symbol || ''
  if (value >= 1000) return `${prefix}${(value / 1000).toFixed(0)}k`
  return `${prefix}${value}`
}

export default function SalesCharts({
  monthlyRevenue = [],
  productRevenue = [],
  categoryRevenue = [],
  bestSellingProducts = [],
  currencyInfo,
  showExtended = false,
  onDrillDown,
}) {
  const isEmpty = monthlyRevenue.length === 0 && productRevenue.length === 0

  if (isEmpty) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-medium text-slate-700">
          No sales records match the selected filters.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Try adjusting the date range or clearing active filters.
        </p>
      </div>
    )
  }

  const topProducts = productRevenue.slice(0, 8)
  const symbol = currencyInfo?.symbol || ''

  const handleExportBestSellers = () => {
    downloadCsv(
      'best_selling_products.csv',
      [
        { key: 'product', label: 'Product' },
        { key: 'category', label: 'Category' },
        { key: 'quantity', label: 'Units Sold' },
        { key: 'orders', label: 'Orders' },
        { key: 'revenue', label: 'Revenue' },
      ],
      bestSellingProducts
    )
  }

  return (
    <section aria-label="Sales analytics charts" className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Monthly Revenue */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Monthly Sales Revenue
              </h3>
              <InfoTooltip text="Total revenue grouped by calendar month, excluding cancelled orders." />
            </div>
            <p className="text-xs text-slate-500">
              Aggregated monthly revenue (excluding cancelled orders)
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyRevenue}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                onClick={(state) => {
                  const month = state?.activeLabel
                  if (month && onDrillDown) {
                    onDrillDown({
                      title: `Transactions in ${month}`,
                      extraParams: { month },
                    })
                  }
                }}
              >
                <defs>
                  <linearGradient id="monthlyRevFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                />
                <YAxis
                  tickFormatter={(v) => formatAxisNumber(v, symbol)}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  width={52}
                />
                <Tooltip
                  formatter={(value) => [
                    formatCurrencyValue(value, currencyInfo),
                    'Revenue',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#4f46e5"
                  strokeWidth={2}
                  fill="url(#monthlyRevFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Product Revenue */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Product Revenue Breakdown
              </h3>
              <InfoTooltip text="Top products ranked by total valid revenue. Click a bar to inspect matching records." />
            </div>
            <p className="text-xs text-slate-500">
              {topProducts.length > 0
                ? 'Top products by revenue in the active selection'
                : 'No Product column mapped in this dataset'}
            </p>
          </div>

          {topProducts.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topProducts}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => formatAxisNumber(v, symbol)}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis
                    type="category"
                    dataKey="product"
                    width={150}
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [
                      formatCurrencyValue(value, currencyInfo),
                      'Revenue',
                    ]}
                    contentStyle={{
                      borderRadius: '8px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="revenue"
                    fill="#4f46e5"
                    radius={[0, 5, 5, 0]}
                    className={onDrillDown ? 'cursor-pointer' : ''}
                    onClick={(entry) => {
                      if (entry?.product && onDrillDown) {
                        onDrillDown({
                          title: `Records for ${entry.product}`,
                          extraParams: { product: entry.product },
                        })
                      }
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-72 items-center justify-center text-xs text-slate-400">
              Product breakdown unavailable
            </div>
          )}
        </div>
      </div>

      {/* Extended Sales Analytics: Category Breakdown & Best-Selling Products */}
      {showExtended && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Category Breakdown */}
          {categoryRevenue.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Category Breakdown
                  </h3>
                  <InfoTooltip text="Revenue split by product category. Click a bar to inspect category transactions." />
                </div>
                <p className="text-xs text-slate-500">
                  Total valid revenue per category
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryRevenue}
                    margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e2e8f0' }}
                    />
                    <YAxis
                      tickFormatter={(v) => formatAxisNumber(v, symbol)}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickLine={false}
                      axisLine={false}
                      width={52}
                    />
                    <Tooltip
                      formatter={(value) => [
                        formatCurrencyValue(value, currencyInfo),
                        'Revenue',
                      ]}
                      contentStyle={{
                        borderRadius: '8px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar
                      dataKey="revenue"
                      fill="#10b981"
                      radius={[5, 5, 0, 0]}
                      className={onDrillDown ? 'cursor-pointer' : ''}
                      onClick={(entry) => {
                        if (entry?.category && onDrillDown) {
                          onDrillDown({
                            title: `Category: ${entry.category}`,
                            extraParams: { category: entry.category },
                          })
                        }
                      }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Best-Selling Products Table */}
          {bestSellingProducts.length > 0 && (
            <div
              className={`rounded-xl border border-slate-200 bg-white p-5 shadow-xs ${
                categoryRevenue.length === 0 ? 'xl:col-span-2' : ''
              }`}
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Best-Selling Products
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click a row to inspect underlying transactions
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportBestSellers}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500" />
                  <span>Export CSV</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="pb-2.5 font-medium">Product</th>
                      {bestSellingProducts[0].quantity !== undefined && (
                        <th className="pb-2.5 text-right font-medium">Units</th>
                      )}
                      <th className="pb-2.5 text-right font-medium">Orders</th>
                      <th className="pb-2.5 text-right font-medium">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bestSellingProducts.map((item) => (
                      <tr
                        key={item.product}
                        onClick={() =>
                          onDrillDown?.({
                            title: `Records for ${item.product}`,
                            extraParams: { product: item.product },
                          })
                        }
                        className={`text-slate-700 ${
                          onDrillDown ? 'cursor-pointer hover:bg-slate-50' : ''
                        }`}
                      >
                        <td className="py-2.5 font-medium text-slate-900">
                          {item.product}
                        </td>
                        {item.quantity !== undefined && (
                          <td className="py-2.5 text-right tabular-nums">
                            {item.quantity.toLocaleString()}
                          </td>
                        )}
                        <td className="py-2.5 text-right tabular-nums">
                          {item.orders.toLocaleString()}
                        </td>
                        <td className="py-2.5 text-right font-medium text-slate-900 tabular-nums">
                          {formatCurrencyValue(item.revenue, currencyInfo)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
