import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { fetchHealthStatus, loadDemoDataset } from '../services/api'
import { DEFAULT_FILTERS } from '../utils/dashboardFilters'

const ROUTE_TITLES = {
  '/': 'Dashboard',
  '/sales-analytics': 'Sales Analytics',
  '/customer-analytics': 'Customer Analytics',
  '/insights': 'Insights',
}

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [health, setHealth] = useState(null)
  const [healthLoading, setHealthLoading] = useState(true)
  const [healthError, setHealthError] = useState(null)
  const [activeDataset, setActiveDataset] = useState(null)
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [loadingDemo, setLoadingDemo] = useState(false)

  const location = useLocation()
  const pageTitle = ROUTE_TITLES[location.pathname] || 'InsightHub'

  const checkHealth = useCallback(async () => {
    setHealthLoading(true)
    setHealthError(null)
    try {
      const data = await fetchHealthStatus()
      setHealth(data)
    } catch (err) {
      setHealth(null)
      setHealthError(err?.message || 'Unable to reach backend API')
    } finally {
      setHealthLoading(false)
    }
  }, [])

  useEffect(() => {
    checkHealth()
  }, [checkHealth])

  const handleDatasetLoaded = useCallback((dataset, isDemo = false) => {
    setActiveDataset(dataset ? { ...dataset, isDemo } : null)
    setFilters(DEFAULT_FILTERS)
  }, [])

  const handleLoadDemo = useCallback(async () => {
    if (
      activeDataset &&
      !activeDataset.isDemo
    ) {
      return
    }
    setLoadingDemo(true)
    try {
      const result = await loadDemoDataset()
      handleDatasetLoaded(result, true)
    } finally {
      setLoadingDemo(false)
    }
  }, [activeDataset, handleDatasetLoaded])

  // Scoped strictly to current browser session state; never deletes backend/other users' data.
  const handleResetDashboard = useCallback(() => {
    if (
      activeDataset &&
      !activeDataset.isDemo
    ) {
      return
    }
    setActiveDataset(null)
    setFilters(DEFAULT_FILTERS)
  }, [activeDataset])

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeDataset={activeDataset}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={pageTitle}
          onOpenSidebar={() => setSidebarOpen(true)}
          health={health}
          healthLoading={healthLoading}
          healthError={healthError}
          onRefreshHealth={checkHealth}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet
              context={{
                health,
                healthLoading,
                healthError,
                refreshHealth: checkHealth,
                activeDataset,
                setActiveDataset: handleDatasetLoaded,
                resetDashboard: handleResetDashboard,
                filters,
                setFilters,
                loadDemo: handleLoadDemo,
                loadingDemo,
              }}
            />
          </div>
        </main>
      </div>
    </div>
  )
}
