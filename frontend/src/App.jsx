import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { AnalyticsLoading } from './components/AnalyticsState'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const SalesAnalytics = lazy(() => import('./pages/SalesAnalytics'))
const CustomerAnalytics = lazy(() => import('./pages/CustomerAnalytics'))
const Insights = lazy(() => import('./pages/Insights'))

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route
            path="/"
            element={
              <Suspense fallback={<AnalyticsLoading label="Loading dashboard..." />}>
                <Dashboard />
              </Suspense>
            }
          />
          <Route
            path="/sales-analytics"
            element={
              <Suspense fallback={<AnalyticsLoading label="Loading sales analytics..." />}>
                <SalesAnalytics />
              </Suspense>
            }
          />
          <Route
            path="/customer-analytics"
            element={
              <Suspense fallback={<AnalyticsLoading label="Loading customer analytics..." />}>
                <CustomerAnalytics />
              </Suspense>
            }
          />
          <Route
            path="/insights"
            element={
              <Suspense fallback={<AnalyticsLoading label="Loading insights..." />}>
                <Insights />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
