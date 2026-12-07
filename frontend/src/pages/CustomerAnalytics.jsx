import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import DashboardFilters from '../components/DashboardFilters'
import CustomerAnalyticsSection from '../components/CustomerAnalyticsSection'
import RecordsDrawer from '../components/RecordsDrawer'
import {
  AnalyticsError,
  AnalyticsLoading,
  NoDatasetEmptyState,
} from '../components/AnalyticsState'
import { fetchCustomerAnalysis } from '../services/api'
import { useAnalyticsData } from '../hooks/useAnalyticsData'
import {
  DEFAULT_FILTERS,
  buildAnalyticsQueryParams,
} from '../utils/dashboardFilters'

export default function CustomerAnalytics() {
  const { activeDataset, filters, setFilters, loadDemo, loadingDemo } =
    useOutletContext()
  const [drillDown, setDrillDown] = useState(null)

  const datasetId = activeDataset?.dataset_id
  const summary = activeDataset?.summary
  const categories = summary?.categories || []
  const dateRange = summary?.date_range
  const currencyInfo = summary?.currency_info
  const hasCategory = summary?.capabilities?.has_category ?? true

  const { data, loading, error, reload } = useAnalyticsData(
    datasetId,
    filters,
    fetchCustomerAnalysis
  )

  if (!datasetId) {
    return <NoDatasetEmptyState onLoadDemo={loadDemo} loadingDemo={loadingDemo} />
  }

  const handleDrillDown = ({ title, extraParams }) => {
    setDrillDown({
      title,
      params: {
        ...buildAnalyticsQueryParams(datasetId, filters),
        ...extraParams,
      },
    })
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
        <AnalyticsLoading label="Loading customer analytics..." />
      ) : error ? (
        <AnalyticsError message={error} onRetry={reload} />
      ) : (
        <CustomerAnalyticsSection
          customerData={data}
          currencyInfo={currencyInfo}
          showFrequencyChart
          onDrillDown={handleDrillDown}
        />
      )}

      <RecordsDrawer
        isOpen={Boolean(drillDown)}
        title={drillDown?.title}
        queryParams={drillDown?.params}
        currencyInfo={currencyInfo}
        onClose={() => setDrillDown(null)}
      />
    </div>
  )
}
