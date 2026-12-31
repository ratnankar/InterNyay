const normalise = value => (value || '').trim().toLowerCase()

export function mapsLink(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || '')}`
}

export function telLink(phone) {
  return `tel:${(phone || '').replace(/\s/g, '')}`
}

function findByStation(entries, stationInput) {
  const q = normalise(stationInput)
  if (!q) return null
  return entries.find(e => e.stations.some(s => normalise(s) === q)) || null
}

export function buildDrtModel(directory) {
  const tribunals = directory?.tribunals || []
  const benches = tribunals.filter(t => t.kind === 'BENCH')
  const highValue = tribunals.find(t => t.kind === 'HIGH_VALUE') || null
  const appellate = tribunals.find(t => t.kind === 'APPELLATE') || null

  const rows = [...benches, ...(highValue ? [highValue] : [])].map((t, i) => ({
    sno: i + 1,
    tribunal: t,
    name: t.name,
    location: t.location,
    phone: t.phone,
    amount: t.amountLabel,
  }))

  return {
    benches,
    highValue,
    appellate,
    rows,
    stationOptions: Array.from(new Set(benches.flatMap(t => t.stations))),
    isEmpty: tribunals.length === 0,
  }
}

export function findDrtTribunalByStation(model, stationInput) {
  return findByStation(model.benches, stationInput)
}

export function buildConsumerModel(directory) {
  const commissions = directory?.commissions || []
  const districts = commissions
    .filter(c => c.kind === 'DISTRICT')
    .map((c, i) => ({ ...c, sno: i + 1 }))

  return {
    districts,
    state: commissions.find(c => c.kind === 'STATE') || null,
    national: commissions.find(c => c.kind === 'NATIONAL') || null,
    stationOptions: Array.from(new Set(districts.flatMap(c => c.stations))),
    isEmpty: commissions.length === 0,
  }
}

export function findConsumerCommissionByStation(model, stationInput) {
  return findByStation(model.districts, stationInput)
}
