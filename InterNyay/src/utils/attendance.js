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
