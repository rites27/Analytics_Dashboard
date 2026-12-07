import { useCallback, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import DashboardFilters from '../components/DashboardFilters'
import SalesCharts from '../components/SalesCharts'
import ForecastChart from '../components/ForecastChart'
import RecordsDrawer from '../components/RecordsDrawer'
import {
  AnalyticsError,
  AnalyticsLoading,
  NoDatasetEmptyState,
} from '../components/AnalyticsState'
import { fetchForecast, fetchSalesAnalysis } from '../services/api'
import { useAnalyticsData } from '../hooks/useAnalyticsData'
import {
  DEFAULT_FILTERS,
  buildAnalyticsQueryParams,
} from '../utils/dashboardFilters'

export default function SalesAnalytics() {
  const { activeDataset, filters, setFilters, loadDemo, loadingDemo } =
    useOutletContext()
  const [drillDown, setDrillDown] = useState(null)

  const datasetId = activeDataset?.dataset_id
  const summary = activeDataset?.summary
  const categories = summary?.categories || []
  const dateRange = summary?.date_range
  const currencyInfo = summary?.currency_info
  const hasCategory = summary?.capabilities?.has_category ?? true

  const fetchSalesBundle = useCallback(async (params) => {
    const [sales, forecast] = await Promise.all([
      fetchSalesAnalysis(params),
      fetchForecast({
        dataset_id: params.dataset_id,
        category: params.category,
      }),
    ])
    return { sales, forecast }
  }, [])

  const { data, loading, error, reload } = useAnalyticsData(
    datasetId,
    filters,
    fetchSalesBundle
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
        <AnalyticsLoading label="Loading sales analytics..." />
      ) : error ? (
        <AnalyticsError message={error} onRetry={reload} />
      ) : data ? (
        <div className="space-y-6">
          <SalesCharts
            monthlyRevenue={data.sales?.monthly_revenue}
            productRevenue={data.sales?.product_revenue}
            categoryRevenue={data.sales?.category_revenue}
            bestSellingProducts={data.sales?.best_selling_products}
            currencyInfo={currencyInfo}
            showExtended
            onDrillDown={handleDrillDown}
          />
          <ForecastChart forecastData={data.forecast} />
        </div>
      ) : null}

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
