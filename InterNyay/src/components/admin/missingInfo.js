const norm = v => String(v || '').trim().toLowerCase()
const roomNo = v => norm(v).replace(/^0+(?=\d)/, '')

export const LISTING_DETAILS = [
  ['courtRoomNo', 'Court no.'], ['building', 'Building'], ['floor', 'Floor'], ['designation', 'Designation'],
  ['courtCode', 'Court code'], ['vcMeetingId', 'VC meeting ID'], ['courtEmail', 'Court email'],
  ['virtualCourtLink', 'VC link'], ['courtReaderName', 'Reader name'], ['courtReaderPhone', 'Reader mobile'],
  ['jurisdiction', 'Jurisdiction'],
]

const sameDistrict = (a, b) => norm(a.court) === norm(b.court) && norm(a.district) === norm(b.district)

export function roomsWithoutJudge(rows, listings) {
  const found = new Map()
  const rooms = rows.filter(r => r.courtNo)

  rooms.forEach(r => {
    const sameNo = rooms.filter(x => sameDistrict(x, r) && roomNo(x.courtNo) === roomNo(r.courtNo))
    const here = listings.filter(l => sameDistrict(l, r) && roomNo(l.courtRoomNo) === roomNo(r.courtNo)
      && (norm(l.building) === norm(r.building) || (!l.building && sameNo.length === 1)))
    if (here.some(l => !l.vacant)) return
    found.set([r.court, r.district, r.building, r.courtNo].map(norm).join('|'), {
      court: r.court, district: r.district || '', building: r.building || '', floor: r.floor || '',
      courtRoomNo: r.courtNo, listingId: here[0]?.id ?? null,
    })
  })

  const shownIds = new Set([...found.values()].map(x => x.listingId))
  listings.filter(l => l.vacant && !shownIds.has(l.id) && !rooms.some(r => sameDistrict(r, l) && roomNo(r.courtNo) === roomNo(l.courtRoomNo)))
    .forEach(l => found.set(`listing-${l.id}`, {
      court: l.court, district: l.district || '', building: l.building || '', floor: l.floor || '',
      courtRoomNo: l.courtRoomNo || '', listingId: l.id,
    }))

  rows.forEach(r => {
    if (rows.some(x => sameDistrict(x, r) && x.courtNo) || listings.some(l => sameDistrict(l, r))) return
    if (!r.district && rows.some(x => norm(x.court) === norm(r.court) && x.district)) return
    found.set(`empty-${norm(r.court)}|${norm(r.district)}`, {
      court: r.court, district: r.district || '', building: '', floor: '', courtRoomNo: '', listingId: null, empty: true,
    })
  })

  return [...found.values()]
}

export function listingsWithGaps(listings) {
  return listings.filter(l => !l.vacant)
    .map(l => ({ ...l, missing: LISTING_DETAILS.filter(([key]) => !String(l[key] || '').trim()).map(([, label]) => label) }))
    .filter(l => l.missing.length)
}

export function judgesWithGaps(profiles) {
  return profiles
    .map(p => ({ ...p, missing: [!p.photo && 'Photo', !p.courtCount && 'Court listing'].filter(Boolean) }))
    .filter(p => p.missing.length)
}
