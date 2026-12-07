import { useOutletContext } from 'react-router-dom'
import DashboardFilters from '../components/DashboardFilters'
import InsightsSection from '../components/InsightsSection'
import {
  AnalyticsError,
  AnalyticsLoading,
  NoDatasetEmptyState,
} from '../components/AnalyticsState'
import { fetchInsights } from '../services/api'
import { useAnalyticsData } from '../hooks/useAnalyticsData'
import { DEFAULT_FILTERS } from '../utils/dashboardFilters'

export default function Insights() {
  const { activeDataset, filters, setFilters, loadDemo, loadingDemo } =
    useOutletContext()
  const datasetId = activeDataset?.dataset_id
  const categories = activeDataset?.summary?.categories || []
  const dateRange = activeDataset?.summary?.date_range
  const hasCategory = activeDataset?.summary?.capabilities?.has_category ?? true

  const { data, loading, error, reload } = useAnalyticsData(
    datasetId,
    filters,
    fetchInsights
  )

  if (!datasetId) {
    return <NoDatasetEmptyState onLoadDemo={loadDemo} loadingDemo={loadingDemo} />
  }

  return (
    <div className="space-y-6">
      <DashboardFilters
        filters={filters}
        categories={categories}
        dateRange={dateRange}
        hasCategory={hasCategory}
        onChange={setFilters}
        onClear={() => setFilters(DEFAULT_FILTERS)}
      />

      {loading ? (
        <AnalyticsLoading label="Generating insights..." />
      ) : error ? (
        <AnalyticsError message={error} onRetry={reload} />
      ) : (
        <InsightsSection insights={data?.insights} />
      )}
    </div>
  )
}
