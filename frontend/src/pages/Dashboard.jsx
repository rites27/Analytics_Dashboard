import { useCallback, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import DatasetUploadSection from '../components/DatasetUploadSection'
import DatasetContextBanner from '../components/DatasetContextBanner'
import DataQualitySummary from '../components/DataQualitySummary'
import DashboardFilters from '../components/DashboardFilters'
import KpiCards from '../components/KpiCards'
import SalesCharts from '../components/SalesCharts'
import CustomerAnalyticsSection from '../components/CustomerAnalyticsSection'
import ForecastChart from '../components/ForecastChart'
import InsightsSection from '../components/InsightsSection'
import RecordsDrawer from '../components/RecordsDrawer'
import BusinessReportModal from '../components/BusinessReportModal'
import {
  AnalyticsError,
  AnalyticsLoading,
  NoDatasetEmptyState,
} from '../components/AnalyticsState'
import {
  fetchCustomerAnalysis,
  fetchDashboard,
  fetchForecast,
  fetchInsights,
  fetchSalesAnalysis,
} from '../services/api'
import { useAnalyticsData } from '../hooks/useAnalyticsData'
import {
  DEFAULT_FILTERS,
  buildAnalyticsQueryParams,
} from '../utils/dashboardFilters'

export default function Dashboard() {
  const {
    activeDataset,
    setActiveDataset,
    resetDashboard,
    filters,
    setFilters,
    loadDemo,
    loadingDemo,
  } = useOutletContext()
  const [drillDown, setDrillDown] = useState(null)
  const [reportOpen, setReportOpen] = useState(false)

  const datasetId = activeDataset?.dataset_id
  const summary = activeDataset?.summary
  const categories = summary?.categories || []
  const capabilities = summary?.capabilities
  const hasCategory = capabilities?.has_category ?? true
  const dateRange = summary?.date_range
  const currencyInfo = summary?.currency_info

  const fetchAllDashboardData = useCallback(async (params) => {
    const [dashboard, sales, customers, forecast, insights] = await Promise.all([
      fetchDashboard(params),
      fetchSalesAnalysis(params),
      fetchCustomerAnalysis(params),
      fetchForecast({
        dataset_id: params.dataset_id,
        category: params.category,
      }),
      fetchInsights(params),
    ])
    return { dashboard, sales, customers, forecast, insights }
  }, [])

  const { data, loading, error, reload } = useAnalyticsData(
    datasetId,
    filters,
    fetchAllDashboardData
  )

  return (
    <div className="space-y-6">
      <DatasetUploadSection
        activeDataset={activeDataset}
        onDatasetLoaded={setActiveDataset}
        onResetDashboard={resetDashboard}
      />

      {!datasetId ? (
        <NoDatasetEmptyState
          onLoadDemo={loadDemo}
          loadingDemo={loadingDemo}
          onUploadClick={() =>
            document.getElementById('upload-file-trigger')?.click()
          }
        />
      ) : (
        <>
          <DatasetContextBanner
            summary={summary}
            onOpenReport={data ? () => setReportOpen(true) : undefined}
          />

          <DataQualitySummary dataQuality={summary?.data_quality} />

          <DashboardFilters
            filters={filters}
            categories={categories}
            dateRange={dateRange}
            hasCategory={hasCategory}
            showComparison
            onChange={setFilters}
            onClear={() => setFilters(DEFAULT_FILTERS)}
          />

          {loading ? (
            <AnalyticsLoading label="Computing analytics from dataset..." />
          ) : error ? (
            <AnalyticsError message={error} onRetry={reload} />
          ) : data ? (
            <div className="space-y-6">
              <KpiCards
                kpis={data.dashboard?.kpis}
                capabilities={capabilities}
                currencyInfo={currencyInfo}
              />

              <SalesCharts
                monthlyRevenue={data.sales?.monthly_revenue}
                productRevenue={data.sales?.product_revenue}
                currencyInfo={currencyInfo}
                onDrillDown={({ title, extraParams }) =>
                  setDrillDown({
                    title,
                    params: {
                      ...buildAnalyticsQueryParams(datasetId, filters),
                      ...extraParams,
                    },
                  })
                }
              />

              <ForecastChart forecastData={data.forecast} />

              <CustomerAnalyticsSection
                customerData={data.customers}
                currencyInfo={currencyInfo}
                onDrillDown={({ title, extraParams }) =>
                  setDrillDown({
                    title,
                    params: {
                      ...buildAnalyticsQueryParams(datasetId, filters),
                      ...extraParams,
                    },
                  })
                }
              />

              <InsightsSection insights={data.insights?.insights} />
            </div>
          ) : null}

          <RecordsDrawer
            isOpen={Boolean(drillDown)}
            title={drillDown?.title}
            queryParams={drillDown?.params}
            currencyInfo={currencyInfo}
            onClose={() => setDrillDown(null)}
          />

          <BusinessReportModal
            isOpen={reportOpen}
            summary={summary}
            data={data}
            onClose={() => setReportOpen(false)}
          />
        </>
      )}
    </div>
  )
}
