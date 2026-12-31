import { formatDate, formatDisplayDate } from './dateUtils'

export const DEFAULT_PERIOD = 'thisMonth'

export const PERIOD_PRESETS = [
  { key: 'thisMonth', label: 'This Month' },
  { key: 'lastMonth', label: 'Last Month' },
  { key: 'last3',     label: 'Last 3 Months' },
  { key: 'last6',     label: 'Last 6 Months' },
]

function addMonths(date, months) {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(date.getDate(), lastDay))
  return target
}

export function periodRange({ period = DEFAULT_PERIOD, year, from = '', to = '' } = {}) {
  const today = new Date()
  const y = today.getFullYear()
  const m = today.getMonth()

  switch (period) {
    case 'thisMonth':
      return { from: formatDate(new Date(y, m, 1)), to: formatDate(new Date(y, m + 1, 0)) }

    case 'lastMonth':
      return { from: formatDate(new Date(y, m - 1, 1)), to: formatDate(new Date(y, m, 0)) }

    case 'last3':
      return { from: formatDate(addMonths(today, -3)), to: formatDate(today) }

    case 'last6':
      return { from: formatDate(addMonths(today, -6)), to: formatDate(today) }

    case 'year': {
      const yr = Number(year) || y
      return { from: `${yr}-01-01`, to: `${yr}-12-31` }
    }

    case 'custom':
      return { from, to }

    default:
      return { from: '', to: '' }
  }
}

function transactionDate(t) {
  return t?.date || t?.recordedOn || ''
}

export function filterByRange(rows, { from = '', to = '' } = {}) {
  if (!from && !to) return rows

  return rows.filter(t => {
    const d = transactionDate(t)
    if (!d) return false
    if (from && d < from) return false
    if (to && d > to) return false
    return true
  })
}

export function availableYears(rows) {
  const years = new Set([new Date().getFullYear()])

  rows.forEach(t => {
    const y = Number(transactionDate(t).slice(0, 4))
    if (y) years.add(y)
  })

  return [...years].sort((a, b) => b - a)
}

export function describeRange({ from, to }) {
  if (from && to) return `${formatDisplayDate(from)} – ${formatDisplayDate(to)}`
  if (from) return `From ${formatDisplayDate(from)}`
  if (to) return `Up to ${formatDisplayDate(to)}`
  return 'All dates'
}
