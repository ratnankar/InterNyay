export const ATTENDANCE_STATUSES = [
  { key: 'PRESENT', label: 'Present', short: 'P', tone: 'present' },
  { key: 'HALF_DAY', label: 'Half day', short: 'H', tone: 'half' },
  { key: 'LEAVE', label: 'Leave', short: 'L', tone: 'leave' },
  { key: 'ABSENT', label: 'Absent', short: 'A', tone: 'absent' },
]

const BY_KEY = Object.fromEntries(ATTENDANCE_STATUSES.map(s => [s.key, s]))

export const statusInfo = key => BY_KEY[key] || null

const pad = n => String(n).padStart(2, '0')

export const monthKeyOf = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number)
  return monthKeyOf(new Date(y, m - 1 + delta, 1))
}

export function monthLabel(key) {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

export function daysOfMonth(key) {
  const [y, m] = key.split('-').map(Number)
  const count = new Date(y, m, 0).getDate()
  return Array.from({ length: count }, (_, i) => `${key}-${pad(i + 1)}`)
}

export function weekdayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

export function indexByAssociate(records) {
  const index = new Map()
  for (const r of records || []) {
    if (!index.has(r.associateId)) index.set(r.associateId, new Map())
    index.get(r.associateId).set(r.date, r)
  }
  return index
}

export function summarize(records) {
  const out = { present: 0, halfDay: 0, leave: 0, absent: 0, marked: 0, percent: null }
  for (const r of records || []) {
    if (r.status === 'PRESENT') out.present += 1
    else if (r.status === 'HALF_DAY') out.halfDay += 1
    else if (r.status === 'LEAVE') out.leave += 1
    else if (r.status === 'ABSENT') out.absent += 1
    else continue
    out.marked += 1
  }
  const worked = out.present + out.halfDay + out.absent
  if (worked > 0) out.percent = Math.round(((out.present + out.halfDay * 0.5) / worked) * 100)
  return out
}

export function addDays(dateStr, delta) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const next = new Date(y, m - 1, d + delta)
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`
}

export function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const letters = parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]
  return letters.toUpperCase()
}

export function leadingBlanks(key) {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).getDay()
}

const csvCell = value => {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function buildCsv(month, team, index) {
  const days = daysOfMonth(month)
  const header = ['Associate', ...days.map(d => Number(d.slice(8))), 'Present', 'Half day', 'Leave', 'Absent', 'Attendance %']
  const rows = team.map(a => {
    const byDate = index.get(a.id) || new Map()
    const s = summarize([...byDate.values()])
    return [
      a.name,
      ...days.map(d => statusInfo(byDate.get(d)?.status)?.short || ''),
      s.present, s.halfDay, s.leave, s.absent, s.percent === null ? '' : s.percent,
    ]
  })
  return [header, ...rows].map(r => r.map(csvCell).join(',')).join('\n')
}
