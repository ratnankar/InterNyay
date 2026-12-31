import { formatDate, formatDay } from './dateUtils'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function parseDateList(csv) {
  const dates = String(csv || '')
    .split(/[,\n]/)
    .map(t => t.trim())
    .filter(t => ISO_DATE.test(t))

  return { dates: [...new Set(dates)].sort() }
}

export function serializeDateList(dates) {
  return [...new Set((dates || []).filter(d => ISO_DATE.test(d)))].sort().join(',')
}

export function validityStatus({ fromDate, tillDate, furtherOrder }) {
  const today = formatDate(new Date())
  if (fromDate && fromDate > today) return 'upcoming'
  if (!furtherOrder && tillDate && tillDate < today) return 'expired'
  return 'active'
}

export function validityText({ fromDate, tillDate, furtherOrder }) {
  const from = formatDay(fromDate)
  const till = formatDay(tillDate)

  if (furtherOrder) return from ? `From ${from} · till further orders` : 'Till further orders'
  if (from && till) return `${from} – ${till}`
  if (from) return `From ${from}`
  if (till) return `Till ${till}`
  return ''
}

export function validityError({ fromDate, tillDate, furtherOrder }) {
  if (!furtherOrder && fromDate && tillDate && tillDate < fromDate) {
    return 'Till date cannot be before the from date'
  }
  return ''
}
