import { isClosedCase } from '../constants/data'

const plain = value => String(value || '').toLowerCase().replace(/\b(district|courts?|complex)\b/g, '').replace(/[^a-z0-9]/g, '')

export function hearingPlaces(cases, districts, today, limit = 8) {
  const seen = new Set()
  const found = []
  const coming = (cases || [])
    .filter(c => c.court && c.nextHearing && c.nextHearing >= today && !isClosedCase(c))
    .sort((a, b) => a.nextHearing.localeCompare(b.nextHearing))
  for (const c of coming) {
    const row = districts.find(d => plain(d.district) === plain(c.district)) || districts.find(d => plain(d.court) === plain(c.court))
    if (!row) continue
    const key = `${c.nextHearing}|${row.district}|${c.courtNo || ''}`
    if (seen.has(key)) continue
    seen.add(key)
    found.push({
      key, date: c.nextHearing, state: row.state || '', district: row.district, name: c.court,
      note: [c.courtNo && `Court No. ${c.courtNo}`, c.title].filter(Boolean).join(' • '),
    })
    if (found.length === limit) break
  }
  return found
}
