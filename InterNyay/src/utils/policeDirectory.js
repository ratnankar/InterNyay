import { orEmpty } from './text'

const office = o => ({
  post:    orEmpty(o?.post),
  address: orEmpty(o?.address),
  email:   orEmpty(o?.email),
  phone:   orEmpty(o?.phone),
})

export function buildStationIndex(directory) {
  const out = []

  ;(directory?.districts || []).forEach(d => {
    ;(d.subDivisions || []).forEach(sd => {
      ;(sd.stations || []).forEach(ps => {
        out.push({
          key: `${d.id}:${sd.id}:${ps.id}`,
          stationId: ps.id,
          station: orEmpty(ps.name),
          stationAddress: orEmpty(ps.address),
          stationPin: orEmpty(ps.pin),
          stationPhone: orEmpty(ps.phone),
          stationEmail: orEmpty(ps.email),
          districtId: d.id,
          district: orEmpty(d.name),
          range: orEmpty(d.range),
          hq: orEmpty(d.hq),
          dcp: office(d.dcp),
          addlDcp: (d.addlDcp || []).map(office),
          caw: office(d.caw),
          acp: office({ post: sd.acp, address: sd.address, email: sd.email, phone: sd.phone }),
          subDivision: orEmpty(sd.acp).replace(/^ACP\s*\/\s*/, ''),
        })
      })
    })
  })

  return out.sort((a, b) => a.station.localeCompare(b.station))
}

export function searchStations(index, query, districtId = 'all') {
  const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const q = norm(query)

  const wanted = Array.isArray(districtId) ? districtId.map(String) : null
  const scope = index.filter(
    e => districtId === 'all'
      || (wanted ? wanted.includes(String(e.districtId)) : String(e.districtId) === String(districtId))
  )
  if (!q) return scope

  const score = e => {
    const st = norm(e.station)
    if (st === q) return 0
    if (st.startsWith(q)) return 1
    if (st.includes(q)) return 2
    if (norm(e.subDivision).includes(q)) return 3
    if ((e.stationPin || '').includes(String(query).trim())) return 4
    if (norm(e.district).includes(q)) return 5
    if (norm(e.stationAddress).includes(q)) return 6
    return 99
  }

  return scope
    .map(e => ({ e, s: score(e) }))
    .filter(x => x.s < 99)
    .sort((a, b) => a.s - b.s || a.e.station.localeCompare(b.e.station))
    .map(x => x.e)
}

export function districtOptions(directory) {
  return [
    { id: 'all', name: 'All Districts' },
    ...(directory?.districts || []).map(d => ({ id: d.id, name: d.name })),
  ]
}

export function buildSourceNote(directory) {
  const districts = directory?.districts || []
  const subs      = districts.reduce((n, d) => n + (d.subDivisions || []).length, 0)
  const stations  = districts.reduce(
    (n, d) => n + (d.subDivisions || []).reduce((m, sd) => m + (sd.stations || []).length, 0), 0)

  const counts = `${stations} territorial police stations · ${subs} sub-divisions · ${districts.length} districts.`
  return [counts, directory?.sourceNote].filter(Boolean).join(' ')
}
