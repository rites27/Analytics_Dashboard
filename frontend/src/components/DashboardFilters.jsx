import { Calendar, Filter, RotateCcw } from 'lucide-react'
import { hasActiveFilters } from '../utils/dashboardFilters'

function shiftIsoDate(isoDate, deltaDays) {
  const dt = new Date(`${isoDate}T00:00:00Z`)
  dt.setUTCDate(dt.getUTCDate() + deltaDays)
  return dt.toISOString().slice(0, 10)
}

const DATE_PRESETS = [
  { id: '30d', label: 'Last 30 Days', days: 29 },
  { id: '90d', label: 'Last 90 Days', days: 89 },
  { id: '12m', label: 'Last 12 Months', days: 364 },
  { id: 'all', label: 'All Time', days: null },
]

export default function DashboardFilters({
  filters,
  categories,
  dateRange,
  hasCategory = true,
  showComparison = false,
  onChange,
  onClear,
}) {
  const active = hasActiveFilters(filters)

  const handleFieldChange = (field) => (event) => {
    onChange({
      ...filters,
      [field]: event.target.value,
    })
  }

  const getPresetRange = (days) => {
    if (!dateRange?.end || days === null) {
      return { startDate: '', endDate: '' }
    }
    const candidateStart = shiftIsoDate(dateRange.end, -days)
    const clampedStart =
      dateRange.start && candidateStart < dateRange.start
        ? dateRange.start
        : candidateStart
    return { startDate: clampedStart, endDate: dateRange.end }
  }

  const isPresetActive = (days) => {
    if (days === null) {
      return !filters.startDate && !filters.endDate
    }
    if (!dateRange?.end) return false
    const expected = getPresetRange(days)
    return (
      filters.startDate === expected.startDate &&
      filters.endDate === expected.endDate
    )
  }

  const applyPreset = (days) => {
    const nextRange = getPresetRange(days)
    onChange({
      ...filters,
      ...nextRange,
    })
  }

  return (
    <section
      aria-label="Dashboard filters"
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      {/* Quick Date Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <span className="text-xs font-medium text-slate-500">Quick Range:</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {DATE_PRESETS.map((preset) => {
            const selected = isPresetActive(preset.days)
            const disabled = preset.days !== null && !dateRange?.end
            return (
              <button
                key={preset.id}
                type="button"
                disabled={disabled}
                onClick={() => applyPreset(preset.days)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
                  selected
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div
          className={`grid flex-1 grid-cols-1 gap-4 ${
            hasCategory ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
          }`}
        >
          {/* Start Date */}
          <div>
            <label
              htmlFor="filter-start-date"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>Start Date</span>
            </label>
            <input
              id="filter-start-date"
              name="startDate"
              type="date"
              value={filters.startDate}
              max={filters.endDate || undefined}
              onChange={handleFieldChange('startDate')}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-2xs transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          {/* End Date */}
          <div>
            <label
              htmlFor="filter-end-date"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>End Date</span>
            </label>
            <input
              id="filter-end-date"
              name="endDate"
              type="date"
              value={filters.endDate}
              min={filters.startDate || undefined}
              onChange={handleFieldChange('endDate')}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-2xs transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          {/* Product Category (only when category is mapped) */}
          {hasCategory && (
            <div>
              <label
                htmlFor="filter-category"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-600"
              >
                <Filter className="h-3.5 w-3.5 text-slate-400" />
                <span>Product Category</span>
              </label>
              <select
                id="filter-category"
                name="category"
                value={filters.category}
                onChange={handleFieldChange('category')}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 shadow-2xs transition-colors focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                <option value="all">All Categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Clear Filters Button */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          {showComparison && (
            <select
              id="filter-comparison-mode"
              name="comparisonMode"
              aria-label="Comparison period"
              value={filters.comparisonMode || 'equivalent'}
              onChange={handleFieldChange('comparisonMode')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-2xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            >
              <option value="equivalent">vs. Equivalent Period</option>
              <option value="month">vs. Previous Month</option>
              <option value="quarter">vs. Previous Quarter</option>
              <option value="year">vs. Previous Year</option>
            </select>
          )}

          <button
            type="button"
            onClick={onClear}
            disabled={!active}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <RotateCcw className="h-4 w-4 text-slate-500" />
            <span>Clear Filters</span>
          </button>
        </div>
      </div>
    </section>
  )
}
