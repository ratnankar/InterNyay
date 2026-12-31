const COURT_NO_NOISE = new Set(['court', 'room', 'no', 'nos', 'number'])

function courtNoKey(value) {
  if (value == null) return null

  let cleaned = String(value)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(s => s && !COURT_NO_NOISE.has(s))
    .join('')

  if (!cleaned) return null
  if (/^\d+$/.test(cleaned)) cleaned = cleaned.replace(/^0+(?=\d)/, '')

  return cleaned
}

function courtNoNumber(value) {
  if (value == null) return null

  const runs = String(value).match(/\d+/g)
  if (!runs || runs.length !== 1) return null

  return runs[0].replace(/^0+(?=\d)/, '')
}

function sameCourtNo(a, b) {
  const x = courtNoKey(a)
  const y = courtNoKey(b)

  if (x == null || y == null) return false
  if (x === y) return true

  const numberA = courtNoNumber(a)
  return numberA != null && numberA === courtNoNumber(b)
}

function judgesForCourtNo(courtNumbers, courtNo) {
  if (courtNoKey(courtNo) == null) return []

  return (courtNumbers || []).filter(j => sameCourtNo(courtNo, j.courtRoomNo))
}

function sameText(a, b) {
  const x = String(a ?? '').trim().toLowerCase()
  const y = String(b ?? '').trim().toLowerCase()

  return x !== '' && x === y
}

export function judgesForRoom(courtNumbers, { courtNo, building, floor } = {}) {
  return judgesForCourtNo(courtNumbers, courtNo)
    .filter(j => !building || !j.building || sameText(j.building, building))
    .filter(j => !floor || !j.floor || sameText(j.floor, floor))
}
