import { pad2 } from './text'

export function formatDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function isPastDate(dateStr) {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr || '') && dateStr < formatDate(new Date())
}

export function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate()
}

export function getFirstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay()
}

export function formatDisplayDate(dateStr) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDay(value) {
  const day = String(value || '').slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? formatDisplayDate(day) : day
}

export function formatShortDate(dateStr) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })
}

export function parseIsoDate(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function hearingCountdown(dateStr) {
  const target = parseIsoDate(dateStr)
  if (Number.isNaN(target.getTime())) return null
  const now = new Date()
  const days = Math.round((target - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000)
  if (days < 0)  return { text: 'Date passed', tone: 'past' }
  if (days === 0) return { text: 'Today', tone: 'soon' }
  if (days === 1) return { text: 'Tomorrow', tone: 'soon' }
  return { text: `In ${days} days`, tone: days <= 7 ? 'soon' : 'later' }
}

const HEARING_REFRESH_HOUR = 17
export function hearingBoxPhase(dateStr, now = new Date()) {
  const target = parseIsoDate(dateStr)
  if (Number.isNaN(target.getTime())) return 'normal'
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (target < today) return 'expired'
  if (target.getTime() === today.getTime() && now.getHours() >= HEARING_REFRESH_HOUR) return 'refresh'
  return 'normal'
}

export function isSunday(dateStr) {
  return !!dateStr && parseIsoDate(dateStr).getDay() === 0
}

export function hearingDateProblem(dateStr, dayFullProblem) {
  if (!dateStr) return ''
  return dayFullProblem ? dayFullProblem(dateStr) : ''
}

export function caseCreatedDate(c) {
  const created = String(c?.createdAt || '')
  if (/^\d{4}-\d{2}-\d{2}/.test(created)) return created.slice(0, 10)

  return ''
}

const indiaDay = date => date.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })

export function isTodayInIndia(iso) {
  const date = new Date(iso || NaN)
  return !Number.isNaN(date.getTime()) && indiaDay(date) === indiaDay(new Date())
}

export function formatTimestamp(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const text = d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
  return `${text} IST`
}

export function hourLabel(h) {
  const twelve = h % 12 === 0 ? 12 : h % 12
  return `${twelve} ${h < 12 ? 'AM' : 'PM'}`
}
