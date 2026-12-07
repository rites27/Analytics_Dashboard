import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { Download } from 'lucide-react'
import InfoTooltip from './InfoTooltip'
import { formatCurrencyValue } from '../utils/formatters'
import { downloadCsv } from '../utils/csvExport'

export default function CustomerAnalyticsSection({
  customerData,
  currencyInfo,
  showFrequencyChart = false,
  onDrillDown,
}) {
  if (!customerData) return null

  if (customerData.available === false) {
    return (
      <section
        aria-label="Customer analytics unavailable"
        className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center"
      >
        <p className="text-sm font-semibold text-slate-800">
          Customer Analytics Unavailable
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {customerData.message ||
            'Map a Customer ID column when uploading your file to view customer analytics.'}
        </p>
      </section>
    )
  }

  const {
    summary,
    monthly_new_vs_returning = [],
    purchase_frequency_distribution = [],
    top_customers = [],
  } = customerData

  if (!summary || summary.total_customers === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <p className="text-sm font-medium text-slate-700">
          No customer transactions match the selected filters.
        </p>
      </div>
    )
  }

  const handleExportCustomers = () => {
    downloadCsv(
      'top_customers.csv',
      [
        { key: 'customer_id', label: 'Customer ID' },
        { key: 'customer_type', label: 'Segment' },
        { key: 'order_count', label: 'Orders' },
        { key: 'total_revenue', label: 'Total Revenue' },
        { key: 'average_order_value', label: 'Avg Order Value' },
        { key: 'first_purchase_date', label: 'First Purchase' },
        { key: 'last_purchase_date', label: 'Last Purchase' },
      ],
      top_customers
    )
  }

  return (
    <section aria-label="Customer analytics" className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Total Customers</p>
          <p className="mt-2 text-xl font-semibold text-slate-900 tabular-nums">
            {summary.total_customers.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">New Customers</p>
          <p className="mt-2 text-xl font-semibold text-indigo-600 tabular-nums">
            {summary.new_customers.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">
            Returning Customers
          </p>
          <p className="mt-2 text-xl font-semibold text-emerald-600 tabular-nums">
            {summary.returning_customers.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-1.5">
            <p className="text-xs font-medium text-slate-500">
              Avg. Purchase Frequency
            </p>
            <InfoTooltip text="Average number of valid orders placed per active customer." />
          </div>
          <p className="mt-2 text-xl font-semibold text-slate-900 tabular-nums">
            {summary.average_purchase_frequency} orders
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Monthly New vs Returning Chart */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              New vs. Returning Customers
            </h3>
            <p className="text-xs text-slate-500">
              {summary.customer_type_definition}
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthly_new_vs_returning}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="new_customers"
                  name="New"
                  stackId="a"
                  fill="#4f46e5"
                />
                <Bar
                  dataKey="returning_customers"
                  name="Returning"
                  stackId="a"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Customers Table */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Top Customers by Revenue
              </h3>
              <p className="text-xs text-slate-500">
                Highest-spending accounts in the selected period
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCustomers}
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
                  <th className="pb-2.5 font-medium">Customer</th>
                  <th className="pb-2.5 font-medium">Type</th>
                  <th className="pb-2.5 text-right font-medium">Orders</th>
                  <th className="pb-2.5 text-right font-medium">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {top_customers.slice(0, 8).map((cust) => (
                  <tr
                    key={cust.customer_id}
                    onClick={() =>
                      onDrillDown?.({
                        title: `Orders for ${cust.customer_id}`,
                        extraParams: { customer_id: cust.customer_id },
                      })
                    }
                    className={`text-slate-700 ${
                      onDrillDown ? 'cursor-pointer hover:bg-slate-50' : ''
                    }`}
                  >
                    <td className="py-2.5 font-mono font-medium text-slate-900">
                      {cust.customer_id}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          cust.customer_type === 'Returning'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-indigo-50 text-indigo-700'
                        }`}
                      >
                        {cust.customer_type}
                      </span>
                    </td>
                    <td className="py-2.5 text-right tabular-nums">
                      {cust.order_count}
                    </td>
                    <td className="py-2.5 text-right font-medium text-slate-900 tabular-nums">
                      {formatCurrencyValue(cust.total_revenue, currencyInfo)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Purchase Frequency Distribution Chart */}
      {showFrequencyChart && purchase_frequency_distribution.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Purchase Frequency Distribution
              </h3>
              <InfoTooltip text="Shows how many customers placed 1, 2, 3, or more valid orders." />
            </div>
            <p className="text-xs text-slate-500">
              Customer count grouped by total valid orders placed
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={purchase_frequency_distribution}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="order_count"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={{ stroke: '#e2e8f0' }}
                  tickFormatter={(v) => `${v} ord`}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  formatter={(value) => [value, 'Customers']}
                  labelFormatter={(label) => `${label} order(s)`}
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="customers"
                  name="Customers"
                  fill="#0284c7"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  )
}
