import { SIDE_ACCUSED, SIDE_COMPLAINANT, caseTypeOptions, isPoliceChallan, reliefOptions, sideSubType } from '../constants/caseCatalog'
import { toFormParty } from './caseParties'
import { getCourtNames, getCourtNosByBuilding, getDistricts, isHighCourt, isOwnDistrict } from '../constants/courts'

const GENERIC = new Set(['court', 'courts', 'complex', 'district', 'of', 'the', 'and'])

const SPELLINGS = { budh: 'buddha', budha: 'buddha' }

const words = text => String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !GENERIC.has(w)).map(w => SPELLINGS[w] || w)

function matchCourtPlace(detail) {
  const said = new Set(words(`${detail.courtName} ${detail.district}`))
  const has = list => list.length > 0 && list.every(w => said.has(w))

  const found = []
  for (const court of getCourtNames()) {
    const courtHit = has(words(court))
    const districts = getDistricts(court)

    if (districts.length === 0) {
      if (courtHit) found.push({ court, district: '', score: 3 })
      continue
    }

    for (const district of districts) {
      const districtHit = !isOwnDistrict(court, district) && has(words(district))
      const score = (courtHit ? 2 : 0) + (districtHit ? 1 : 0) + (courtHit && isOwnDistrict(court, district) ? 1 : 0)
      if (score > 0) found.push({ court, district, score })
    }
  }

  if (found.length === 0) return null

  const top = Math.max(...found.map(f => f.score))
  const best = found.filter(f => f.score === top)
  if (best.length === 1) return { court: best[0].court, district: best[0].district }

  const courts = [...new Set(best.map(b => b.court))]
  return courts.length === 1 ? { court: courts[0], district: '' } : null
}

const roomNumber = text => {
  const t = String(text ?? '').trim().toLowerCase().replace(/^(court\s*)?(room\s*)?(no\.?\s*)?/, '').replace(/^0+(?=\d)/, '')
  return t
}

function matchRoom(court, district, courtNo) {
  const wanted = roomNumber(courtNo)
  if (!court || !wanted) return null

  const hits = getCourtNosByBuilding(court, district)
    .flatMap(g => g.rooms.filter(r => roomNumber(r.courtNo) === wanted).map(r => ({ courtNo: r.courtNo, building: g.building, floor: r.floor })))

  return hits.length === 1 ? hits[0] : null
}

function matchCatalog(nature, caseType, hasFir) {
  if (!nature) return { reliefSought: '', caseType: '' }
  const wanted = String(caseType || '').trim().toLowerCase()

  if (wanted) {
    for (const relief of reliefOptions(nature)) {
      const type = caseTypeOptions(nature, relief).find(t => t.trim().toLowerCase() === wanted)
      if (type) return { reliefSought: relief, caseType: type }
    }
  }

  if (nature === 'Criminal' && hasFir) {
    const relief = reliefOptions(nature).find(isPoliceChallan)
    if (relief) {
      const types = caseTypeOptions(nature, relief)
      return { reliefSought: relief, caseType: types.length === 1 ? types[0] : '' }
    }
  }

  return { reliefSought: '', caseType: '' }
}

const NAME_NOISE = new Set(['mr', 'mrs', 'ms', 'miss', 'shri', 'sh', 'smt', 'shrimati', 'dr', 'adv', 'advocate', 'm', 's', 'ms', 'and', 'the', 'late'])
const nameWords = text => String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !NAME_NOISE.has(w))

export function sameName(a, b) {
  const x = nameWords(a), y = nameWords(b)
  if (x.length === 0 || y.length === 0) return false
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  if (short.length === 1 && long.length > 1) return false
  return short.every(w => long.includes(w))
}

export function courtNameOf(detail, client) {
  if (!detail || !client) return ''
  const listed = [...(detail.petitioners || []), ...(detail.respondents || [])]
  const names = [client.name, ...(client.otherNames || [])]
  for (const n of names) {
    const hit = listed.find(l => sameName(l, n))
    if (hit) return String(hit).trim()
  }
  return ''
}

export function detectSide(detail, name, { advocates = false } = {}) {
  if (!detail || !String(name || '').trim()) return null

  const petitioner = (advocates ? detail.petitionerAdvocates : detail.petitioners) || []
  const respondent = (advocates ? detail.respondentAdvocates : detail.respondents) || []
  const onPetitioner = petitioner.some(n => sameName(n, name))
  const onRespondent = respondent.some(n => sameName(n, name))

  if (onPetitioner === onRespondent) return null
  return onPetitioner ? SIDE_COMPLAINANT : SIDE_ACCUSED
}

export function cnrCaseTitle(detail) {
  const side = list => {
    const names = (Array.isArray(list) ? list : []).map(n => String(n || '').trim()).filter(Boolean)
    if (names.length === 0) return ''
    return names.length > 1 ? `${names[0]} & Ors.` : names[0]
  }

  const left = side(detail?.petitioners)
  const right = side(detail?.respondents)
  if (!left && !right) return caseNumberTitle(detail)
  return `${left || '…'} v. ${right || '…'}`
}

function caseNumberTitle(detail) {
  const no = String(detail?.caseNo || '').trim()
  const type = String(detail?.caseType || '').trim()
  if (no) return type && !no.toLowerCase().includes(type.toLowerCase()) ? `${type} ${no}` : no
  return type || (detail?.cnr ? `Case ${detail.cnr}` : '')
}

function cnrOpponents(detail, side) {
  const names = (side === SIDE_COMPLAINANT ? detail?.respondents : detail?.petitioners) || []
  return names.map(n => String(n || '').trim()).filter(Boolean).map(name => toFormParty({ name }))
}

function cnrOurSide(detail, side, nature = '') {
  const names = (side === SIDE_COMPLAINANT ? detail?.petitioners : detail?.respondents) || []
  return names
    .map(n => String(n || '').trim()).filter(Boolean)
    .map(name => toFormParty({ name, subType: sideSubType(side, nature) }))
}

export function cnrDetailToForm(detail, { advocateName = '' } = {}) {
  const nature = detail.caseNature === 'Criminal' || detail.caseNature === 'Civil' ? detail.caseNature : ''

  const place = matchCourtPlace(detail)
  const room = place ? matchRoom(place.court, place.district, detail.courtNo) : null
  const catalog = matchCatalog(nature, detail.caseType, !!detail.firNo)

  const side = detectSide(detail, advocateName, { advocates: true })
    || (isPoliceChallan(catalog.reliefSought) ? SIDE_ACCUSED : SIDE_COMPLAINANT)

  return {
    cnrNo: detail.cnr || '',
    caseNo: detail.caseNo || '',
    filingDate: detail.filingDate || '',
    registrationDate: detail.registrationDate || '',
    firstHearingDate: detail.firstHearingDate || '',
    caseStage: detail.caseStage || '',
    actsSections: detail.actsSections || '',
    decisionDate: detail.decisionDate || '',
    disposalNature: detail.disposalNature || '',
    nextHearing: detail.nextHearing || '',

    caseNature: nature,
    ...catalog,

    ...(place ? {
      court: place.court,
      district: isHighCourt(place.court) ? '' : place.district,
      courtNo: room?.courtNo || '',
      building: room?.building || '',
      floor: room?.floor || '',
    } : {}),

    ...(isPoliceChallan(catalog.reliefSought) ? { firNo: detail.firNo || '', firSection: String(detail.actsSections || '').slice(0, 1000), policeStation: detail.policeStation || '' } : {}),

    clientSide: side,
    opponents: cnrOpponents(detail, side),
    nonClients: cnrOurSide(detail, side, nature),

    title: '',
    titleEdited: false,

    cnrDetail: detail,
  }
}
