import {
  DollarSign,
  ShoppingCart,
  Receipt,
  Users,
  TrendingUp,
  TrendingDown,
} from 'lucide-react'
import InfoTooltip from './InfoTooltip'
import { formatCurrencyValue } from '../utils/formatters'

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US')

export default function KpiCards({ kpis, capabilities, currencyInfo }) {
  if (!kpis) return null

  const growth = kpis.revenue_growth_pct
  const hasPrev = kpis.has_previous_data !== false
  const hasGrowth = hasPrev && typeof growth === 'number'
  const isPositiveGrowth = hasGrowth && growth >= 0
  const revDiff = kpis.revenue_diff
  const ordersGrowth = kpis.orders_growth_pct
  const ordersDiff = kpis.orders_diff
  const hasCustomer =
    capabilities?.has_customer !== false && kpis.unique_customers !== null
  const hasOrderId = capabilities?.has_order_id !== false

  const cards = [
    {
      label: 'Total Revenue',
      tooltip:
        'Sum of revenue across all valid (non-cancelled) records in the selected date range and category.',
      value: formatCurrencyValue(kpis.total_revenue ?? 0, currencyInfo),
      icon: DollarSign,
      accent: 'bg-indigo-50 text-indigo-600',
      subtext: hasGrowth ? (
        <span
          className={`inline-flex items-center gap-1 text-xs font-medium ${
            isPositiveGrowth ? 'text-emerald-600' : 'text-rose-600'
          }`}
        >
          {isPositiveGrowth ? (
            <TrendingUp className="h-3.5 w-3.5" />
          ) : (
            <TrendingDown className="h-3.5 w-3.5" />
          )}
          {growth > 0 ? `+${growth}%` : `${growth}%`} (
          {revDiff >= 0 ? '+' : '-'}
          {formatCurrencyValue(Math.abs(revDiff ?? 0), currencyInfo)})
        </span>
      ) : (
        <span className="text-xs text-slate-400">
          No prior period data
        </span>
      ),
    },
    {
      label: hasOrderId ? 'Total Orders' : 'Total Records',
      tooltip: hasOrderId
        ? 'Count of valid (non-cancelled) orders in the active selection.'
        : 'Count of active rows in the selection (Order ID column was not mapped).',
      value: NUMBER_FORMATTER.format(kpis.total_orders ?? 0),
      icon: ShoppingCart,
      accent: 'bg-emerald-50 text-emerald-600',
      subtext:
        hasPrev && typeof ordersGrowth === 'number' ? (
          <span
            className={`text-xs font-medium ${
              ordersGrowth >= 0 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {ordersGrowth > 0 ? `+${ordersGrowth}%` : `${ordersGrowth}%`} (
            {ordersDiff >= 0 ? '+' : ''}
            {ordersDiff}) vs prior
          </span>
        ) : (
          <span className="text-xs text-slate-500">
            {hasOrderId ? 'Valid non-cancelled orders' : 'Active dataset rows'}
          </span>
        ),
    },
    {
      label: hasOrderId ? 'Avg. Order Value' : 'Avg. Record Value',
      tooltip: 'Total Revenue divided by Total Orders/Records.',
      value: formatCurrencyValue(kpis.average_order_value ?? 0, currencyInfo),
      icon: Receipt,
      accent: 'bg-amber-50 text-amber-600',
      subtext: (
        <span className="text-xs text-slate-500">
          {hasOrderId ? 'Revenue per valid order' : 'Revenue per active row'}
        </span>
      ),
    },
    {
      label: 'Unique Customers',
      tooltip:
        'Number of distinct Customer IDs with at least one valid order in the selected range.',
      value: hasCustomer
        ? NUMBER_FORMATTER.format(kpis.unique_customers ?? 0)
        : 'Unavailable',
      icon: Users,
      accent: 'bg-sky-50 text-sky-600',
      subtext: (
        <span className="text-xs text-slate-500">
          {hasCustomer ? 'Active ordering accounts' : 'Customer ID not mapped'}
        </span>
      ),
    },
  ]

  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map(({ label, tooltip, value, icon: Icon, accent, subtext }) => (
        <div
          key={label}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500">{label}</span>
              <InfoTooltip text={tooltip} label={`About ${label}`} />
            </div>
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${accent}`}
            >
              <Icon className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {value}
          </p>
          <div className="mt-1.5">{subtext}</div>
        </div>
      ))}
    </section>
  )
}
