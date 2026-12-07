/**
 * Format numeric monetary values consistently with 2 decimal places without assuming USD from '$'.
 */
export function formatCurrencyValue(value, currencyInfo) {
  const num = Number(value ?? 0)
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num)

  const symbol = currencyInfo?.symbol
  if (symbol) {
    return `${symbol}${formatted}`
  }
  if (currencyInfo?.code) {
    return `${currencyInfo.code} ${formatted}`
  }
  return formatted
}
