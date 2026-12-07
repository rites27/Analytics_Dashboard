import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { Info } from 'lucide-react'
import InfoTooltip from './InfoTooltip'

function formatDollarAxis(value) {
  if (value >= 1000) return `$${(value / 1000).toFixed(0)}k`
  return `$${value}`
}

export default function ForecastChart({ forecastData }) {
  if (!forecastData) return null

  const { status, message, disclaimer, historical = [], forecast = [] } =
    forecastData

  // Show recent 60 historical days + 30 predicted days for readability
  const recentHistorical = historical.slice(-60).map((item) => ({
    date: item.date,
    actual: item.revenue,
    estimated: null,
  }))

  const estimatedPoints = forecast.map((item) => ({
    date: item.date,
    actual: null,
    estimated: item.predicted_revenue,
  }))

  const chartData = [...recentHistorical, ...estimatedPoints]

  return (
    <section
      aria-label="Sales forecast"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              30-Day Sales Forecast
            </h3>
            <InfoTooltip text="Uses a baseline linear trend over historical daily revenue. Predictions are estimates only and do not guarantee future sales." />
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">
              Estimated
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{message}</p>
        </div>
      </div>

      {status === 'insufficient_data' ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          {message}
        </div>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={formatDollarAxis}
                tick={{ fontSize: 11, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                width={48}
              />
              <Tooltip
                formatter={(value, name) => [
                  `$${Number(value).toLocaleString()}`,
                  name === 'estimated' ? 'Estimated Revenue' : 'Historical Revenue',
                ]}
                contentStyle={{
                  borderRadius: '8px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line
                type="monotone"
                dataKey="actual"
                name="Historical Revenue"
                stroke="#4f46e5"
                strokeWidth={2}
                dot={false}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="estimated"
                name="Estimated Forecast"
                stroke="#d97706"
                strokeWidth={2}
                strokeDasharray="5 5"
                dot={false}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {disclaimer && (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>{disclaimer}</span>
        </div>
      )}
    </section>
  )
}
