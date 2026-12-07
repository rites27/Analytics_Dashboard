function escapeCsvCell(value) {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Trigger a client-side CSV file download for table data.
 */
export function downloadCsv(filename, columns, rows) {
  if (!Array.isArray(rows) || rows.length === 0) return

  const headerLine = columns.map((c) => escapeCsvCell(c.label)).join(',')
  const bodyLines = rows.map((row) =>
    columns.map((c) => escapeCsvCell(row[c.key])).join(',')
  )
  const csvContent = [headerLine, ...bodyLines].join('\r\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
