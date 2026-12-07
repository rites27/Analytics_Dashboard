import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export async function fetchHealthStatus() {
  const { data } = await api.get('/health')
  return data
}

export async function previewUpload(
  file,
  { sheetName = null, dateColumn = null, dateFormat = null } = {}
) {
  const formData = new FormData()
  formData.append('file', file)
  if (sheetName) formData.append('sheet_name', sheetName)
  if (dateColumn) formData.append('date_column', dateColumn)
  if (dateFormat) formData.append('date_format', dateFormat)

  const { data } = await api.post('/upload/preview', formData, {
    timeout: 120000,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  return data
}

export async function uploadDataset(
  file,
  { columnMapping = null, dateFormat = null, sheetName = null } = {}
) {
  const formData = new FormData()
  formData.append('file', file)
  if (columnMapping) {
    formData.append('column_mapping', JSON.stringify(columnMapping))
  }
  if (dateFormat) formData.append('date_format', dateFormat)
  if (sheetName) formData.append('sheet_name', sheetName)

  const { data } = await api.post('/upload', formData, {
    timeout: 120000,
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
  return data
}

export async function loadDemoDataset() {
  const { data } = await api.get('/demo-data')
  return data
}

export async function fetchDashboard(params) {
  const { data } = await api.get('/dashboard', { params })
  return data
}

export async function fetchSalesAnalysis(params) {
  const { data } = await api.get('/sales-analysis', { params })
  return data
}

export async function fetchCustomerAnalysis(params) {
  const { data } = await api.get('/customer-analysis', { params })
  return data
}

export async function fetchForecast(params) {
  const { data } = await api.get('/forecast', { params })
  return data
}

export async function fetchInsights(params) {
  const { data } = await api.get('/insights', { params })
  return data
}

export async function fetchRecords(params) {
  const { data } = await api.get('/records', { params })
  return data
}

/**
 * Extract a plain-English message and validation error list from an Axios error.
 */
export function extractApiError(error) {
  const status = error?.response?.status
  const detail = error?.response?.data?.detail

  if (detail && typeof detail === 'object') {
    const countSuffix =
      typeof detail.invalid_records_count === 'number'
        ? ` (${detail.invalid_records_count} invalid row(s) found)`
        : ''
    return {
      message: `${detail.message || 'The uploaded file could not be processed.'}${countSuffix}`,
      errors: Array.isArray(detail.errors) ? detail.errors : [],
    }
  }
  if (typeof detail === 'string') {
    return { message: detail, errors: [] }
  }
  if (status === 413) {
    return {
      message: 'This file is larger than the 10 MB upload limit. Please split or compress the file and try again.',
      errors: [],
    }
  }
  if (error?.code === 'ECONNABORTED') {
    return {
      message: 'The request timed out while waiting for the server. Please try again.',
      errors: [],
    }
  }
  if (!error?.response) {
    return {
      message: 'Cannot reach the analytics server right now. Please make sure the backend is running and try again.',
      errors: [],
    }
  }
  return {
    message: 'Something went wrong while processing your request. Please try again.',
    errors: [],
  }
}

export default api
