import { useCallback, useEffect, useState } from 'react'
import { extractApiError } from '../services/api'
import { buildAnalyticsQueryParams } from '../utils/dashboardFilters'

/**
 * Reusable hook to fetch analytics data whenever dataset_id or filters change.
 */
export function useAnalyticsData(datasetId, filters, fetcher) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    if (!datasetId) {
      setData(null)
      setError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const params = buildAnalyticsQueryParams(datasetId, filters)
      const result = await fetcher(params)
      setData(result)
    } catch (err) {
      setData(null)
      setError(extractApiError(err).message)
    } finally {
      setLoading(false)
    }
  }, [datasetId, filters, fetcher])

  useEffect(() => {
    load()
  }, [load])

  return { data, loading, error, reload: load }
}
