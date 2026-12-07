export const DEFAULT_FILTERS = {
  startDate: '',
  endDate: '',
  category: 'all',
  comparisonMode: 'equivalent',
}

/**
 * Return true when any filter deviates from DEFAULT_FILTERS.
 */
export function hasActiveFilters(filters) {
  return (
    Boolean(filters.startDate) ||
    Boolean(filters.endDate) ||
    (filters.category && filters.category !== 'all') ||
    (filters.comparisonMode && filters.comparisonMode !== 'equivalent')
  )
}

/**
 * Convert UI filter state and dataset_id into FastAPI query parameters.
 */
export function buildAnalyticsQueryParams(datasetId, filters = DEFAULT_FILTERS) {
  const params = { dataset_id: datasetId }
  if (filters.startDate) params.start_date = filters.startDate
  if (filters.endDate) params.end_date = filters.endDate
  if (filters.category && filters.category !== 'all') {
    params.category = filters.category
  }
  if (filters.comparisonMode) {
    params.comparison_mode = filters.comparisonMode
  }
  return params
}
