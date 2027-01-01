import { sessionStore } from '../utils/sessionStore'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import api from '../services/api'
import { onLiveRefresh } from '../utils/liveRefresh'

export const STATE_ORDER = ['Delhi', 'Haryana', 'Uttar Pradesh']

const stateRank = state => {
  const i = STATE_ORDER.indexOf(state)
  return i < 0 ? STATE_ORDER.length : i
}

const EMPTY = { rows: [], loaded: false, courtNames: [], districtNames: [], hierarchy: {}, highCourts: [], states: [], stateOfCourt: {} }

let snapshot = EMPTY
let inFlight = null
const listeners = new Set()

function build(rows) {
  const hierarchy = {}
  const highCourts = []
  const stateOfCourt = {}

  rows.forEach(r => {
    if (r.state) stateOfCourt[r.court] = r.state
    if (!hierarchy[r.court]) hierarchy[r.court] = []
    if (r.district && !hierarchy[r.court].includes(r.district)) hierarchy[r.court].push(r.district)
    if (r.highCourt && !highCourts.includes(r.court)) highCourts.push(r.court)
  })

  const courtNames = Object.keys(hierarchy)
    .filter(c => !highCourts.includes(c))
    .sort((a, b) => stateRank(stateOfCourt[a]) - stateRank(stateOfCourt[b]))
  const states = [...new Set(courtNames.map(c => stateOfCourt[c]).filter(Boolean))]
  return {
    rows,
    loaded: true,
    courtNames,
    districtNames: [...new Set(courtNames.flatMap(c => hierarchy[c]))],
    hierarchy,
    highCourts,
    states,
    stateOfCourt,
  }
}

function publish(next) {
  snapshot = next
  listeners.forEach(l => l())
}

export function loadCourts(force = false) {
  if (snapshot.loaded && !force) return Promise.resolve(snapshot)
  if (inFlight) return inFlight

  inFlight = api.courts.list()
    .then(rows => { publish(build(Array.isArray(rows) ? rows : [])); return snapshot })
    .finally(() => { inFlight = null })
  return inFlight
}

if (typeof window !== 'undefined') {
  onLiveRefresh(() => { if (snapshot.loaded) loadCourts(true).catch(() => {}) })
}

export function resetCourts() { publish(EMPTY) }

const subscribe = l => { listeners.add(l); return () => listeners.delete(l) }
const getSnapshot = () => snapshot

export function useCourts() {
  const data = useSyncExternalStore(subscribe, getSnapshot)
  useEffect(() => { if (!snapshot.loaded) loadCourts().catch(() => {}) }, [])
  return data
}

const NO_PREFS = { loaded: false, custom: false, saved: [], effective: [], defaultId: null }

let prefSnapshot = NO_PREFS
let prefInFlight = null
const prefListeners = new Set()

function publishPrefs(next) {
  prefSnapshot = next
  prefListeners.forEach(l => l())
}

function normalizePrefs(d) {
  return {
    loaded: true,
    custom: !!d?.custom,
    saved: Array.isArray(d?.saved) ? d.saved : [],
    effective: Array.isArray(d?.effective) ? d.effective : [],
    defaultId: d?.defaultId ?? null,
  }
}

export function loadCourtPreferences(force = false) {
  if (prefSnapshot.loaded && !force) return Promise.resolve(prefSnapshot)
  if (prefInFlight) return prefInFlight

  prefInFlight = api.courtPreferences.get()
    .then(d => { publishPrefs(normalizePrefs(d)); return prefSnapshot })
    .catch(() => { if (!prefSnapshot.loaded) publishPrefs({ ...NO_PREFS, loaded: true }); return prefSnapshot })
    .finally(() => { prefInFlight = null })
  return prefInFlight
}

export function setCourtPreferences(d) { publishPrefs(normalizePrefs(d)) }

export function resetCourtPreferences() { publishPrefs(NO_PREFS) }

const prefSubscribe = l => { prefListeners.add(l); return () => prefListeners.delete(l) }
const getPrefSnapshot = () => prefSnapshot

export function useCourtPreferences() {
  const data = useSyncExternalStore(prefSubscribe, getPrefSnapshot)
  useEffect(() => { if (!prefSnapshot.loaded) loadCourtPreferences() }, [])
  return data
}

function preferredPlaces(prefs, table, districtOnly) {
  return prefs.effective.filter(p => {
    if (!table.hierarchy[p.court]) return false
    if (table.highCourts.includes(p.court)) return !districtOnly
    return (table.hierarchy[p.court] || []).includes(p.district)
  })
}

function startPlace(table, prefs) {
  const first = preferredPlaces(prefs, table, true)[0]
  if (first) return { court: first.court, district: first.district }
  const c = table.courtNames[0] || ''
  return { court: c, district: c ? (table.hierarchy[c] || [])[0] || '' : '' }
}

export function useMyCourts() {
  const table = useCourts()
  const prefs = useCourtPreferences()
  return useMemo(() => (table.loaded && prefs.loaded ? preferredPlaces(prefs, table, true) : []), [table, prefs])
}

export function useDefaultCourt() {
  const table = useCourts()
  const prefs = useCourtPreferences()
  return useMemo(() => {
    const ready = table.loaded && prefs.loaded
    const first = ready ? preferredPlaces(prefs, table, false)[0] : null
    return {
      ready,
      court: first?.court || '',
      district: first?.district || '',
      courts: ready ? [...new Set(preferredPlaces(prefs, table, false).map(p => p.court))] : [],
      districtOf: court => preferredPlaces(prefs, table, false).find(p => p.court === court)?.district || '',
    }
  }, [table, prefs])
}

const selectionKey = scope => {
  let id = 'guest'
  try { id = JSON.parse(localStorage.getItem('internyay_user') || 'null')?.id ?? 'guest' } catch {}
  return `internyay_pref_${id}_court_selection_${scope}`
}
function readSelection(scope, untilReload) {
  if (untilReload) return sessionStore.get(selectionKey(scope)) || null
  try {
    const v = JSON.parse(localStorage.getItem(selectionKey(scope)) || 'null')
    return v && typeof v.court === 'string' && typeof v.district === 'string' ? v : null
  } catch { return null }
}
function writeSelection(scope, court, district, untilReload) {
  if (untilReload) { sessionStore.set(selectionKey(scope), { court, district }); return }
  try { localStorage.setItem(selectionKey(scope), JSON.stringify({ court, district })) } catch {}
}
function selectionStillValid(sel, table) {
  if (!sel) return false
  if (sel.court === 'All') return true
  const districts = table.hierarchy[sel.court]
  if (!districts) return false
  return sel.district === 'All' || sel.district === '' || districts.includes(sel.district)
}

export function useCourtSelection(scope = 'default', { untilReload = false } = {}) {
  const table = useCourts()
  const prefs = useCourtPreferences()
  const ready = table.loaded && prefs.loaded
  const start = useMemo(() => startPlace(table, prefs), [table, prefs])

  const [first] = useState(() => {
    const saved = readSelection(scope, untilReload)
    return selectionStillValid(saved, table) ? saved : start
  })
  const [court, setCourtState] = useState(first.court)
  const [district, setDistrictState] = useState(first.district)
  const picked = useRef(false)
  const current = useRef({ court: first.court, district: first.district })

  useEffect(() => {
    if (!ready || picked.current) return
    const saved = readSelection(scope, untilReload)
    const place = selectionStillValid(saved, table) ? saved : start
    current.current = { court: place.court, district: place.district }
    setCourtState(place.court)
    setDistrictState(place.district)
  }, [ready, scope, table, start, untilReload])

  const setCourt = useCallback((c, remember = true) => {
    picked.current = true
    current.current = { ...current.current, court: c }
    setCourtState(c)
    if (remember) writeSelection(scope, current.current.court, current.current.district, untilReload)
  }, [scope, untilReload])
  const setDistrict = useCallback((d, remember = true) => {
    picked.current = true
    current.current = { ...current.current, district: d }
    setDistrictState(d)
    if (remember) writeSelection(scope, current.current.court, current.current.district, untilReload)
  }, [scope, untilReload])

  return { court, setCourt, district, setDistrict, ready }
}

export const isOwnDistrict = (court, district) => !!court && court === district

export const isNamedAfter = (court, district) => isOwnDistrict(court, district) || court === `${district} District Court`

export const getStates = () => snapshot.states

export const stateOf = court => snapshot.stateOfCourt[court] || ''

export const courtsInState = (courts, state) => (state ? courts.filter(c => stateOf(c) === state) : courts)

export const highCourtsIn = state => snapshot.highCourts.filter(c => !state || !stateOf(c) || stateOf(c) === state)

export const firstCourtIn = (state, favoured = []) => {
  const inState = courtsInState(snapshot.courtNames, state)
  return favoured.find(c => inState.includes(c)) || inState[0] || ''
}

export const groupCourtsByState = courts => {
  const groups = new Map()
  ;[...courts]
    .sort((a, b) => stateRank(stateOf(a)) - stateRank(stateOf(b)))
    .forEach(c => {
      const state = stateOf(c)
      if (!groups.has(state)) groups.set(state, [])
      groups.get(state).push(c)
    })
  return [...groups]
}

export const courtTitle = court => (!court || /court|tribunal/i.test(court) ? court || '' : `${court} Court`)

export const getCourtNames = () => snapshot.courtNames

export const getDistricts = court => snapshot.hierarchy[court] || []

export const hasNamedDistricts = court => getDistricts(court).some(d => !isOwnDistrict(court, d))

const uniq = list => [...new Set(list)]
const sameDistrict = (r, district) => (r.district || '') === (district || '')

export const getBuildings = (court, district) =>
  uniq(snapshot.rows.filter(r => r.court === court && sameDistrict(r, district) && r.building).map(r => r.building))

export const getCourtNos = (court, district, building, floor) =>
  uniq(snapshot.rows
    .filter(r => r.court === court && sameDistrict(r, district) && r.courtNo
      && (building === undefined || (r.building || '') === building)
      && (floor === undefined || (r.floor || '') === floor))
    .map(r => r.courtNo))

export const getCourtNosByBuilding = (court, district) => {
  const groups = new Map()
  snapshot.rows
    .filter(r => r.court === court && sameDistrict(r, district) && r.courtNo)
    .forEach(r => {
      const b = r.building || ''
      if (!groups.has(b)) groups.set(b, [])
      if (!groups.get(b).some(x => x.courtNo === r.courtNo && x.floor === (r.floor || ''))) {
        groups.get(b).push({ courtNo: r.courtNo, floor: r.floor || '' })
      }
    })
  return [...groups].map(([building, rooms]) => ({ building, rooms, courtNos: rooms.map(x => x.courtNo) }))
}

const findRoom = (court, district, courtNo) => {
  const hits = getCourtNosByBuilding(court, district)
    .flatMap(g => g.rooms.filter(r => r.courtNo === courtNo).map(r => ({ building: g.building, floor: r.floor })))
  return hits.length === 1 ? hits[0] : { building: '', floor: '' }
}

export const getFloors = (court, district, building) =>
  uniq(snapshot.rows
    .filter(r => r.court === court && sameDistrict(r, district) && (r.building || '') === (building || '') && r.floor)
    .map(r => r.floor))

export function caseRoom(c) {
  if (!c?.courtNo) return { building: '', floor: '' }
  const { court, district } = splitCaseCourt(c)
  if (c.building) {
    if (c.floor) return { building: c.building, floor: c.floor }
    const floors = [...new Set(snapshot.rows
      .filter(r => r.court === court && sameDistrict(r, district) && r.building === c.building && r.courtNo === c.courtNo && r.floor)
      .map(r => r.floor))]
    return { building: c.building, floor: floors.length === 1 ? floors[0] : '' }
  }
  return findRoom(court, district, c.courtNo)
}

const floorLabel = floor => {
  const f = String(floor || '').trim()
  if (!f) return ''
  return /^floor\b/i.test(f) || /floor$/i.test(f) || /^[a-z]/i.test(f) && !/^\d/.test(f) && !/^[a-z]\d*$/i.test(f) ? f : `Floor ${f}`
}
const FLOOR_WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 }
export function floorRank(floor) {
  const f = String(floor || '').trim().toLowerCase()
  if (!f) return 1000
  if (/basement|lower ground/.test(f)) return -1
  if (/ground|^g$/.test(f)) return 0
  const n = f.match(/\d+/)
  if (n) return Number(n[0])
  const w = FLOOR_WORDS.findIndex(x => f.includes(x))
  if (w >= 0) return w + 1
  const r = f.replace(/\s*floor\s*/g, '').trim()
  return ROMAN[r] || 999
}

export const buildingWithFloor = (building, floor) => (building ? (floor ? `${building} (${floorLabel(floor)})` : building) : '')

export function roomLabel(c) {
  const { building, floor } = caseRoom(c)
  return buildingWithFloor(building, floor)
}

export const isJuvenileBoard = court => !!court && snapshot.rows.some(r => r.court === court && r.juvenileJusticeBoard)

export const isJuvenileBoardCase = c => isJuvenileBoard(c?.court)

export const isHighCourt = court => snapshot.highCourts.includes(court)

export function splitCaseCourt(c) {
  return { court: c?.court || '', district: c?.district || '' }
}

export function caseCourtLabel(c) {
  const { court, district } = splitCaseCourt(c)
  if (!court) return ''
  if (isHighCourt(court)) return court
  if (!district || isNamedAfter(court, district)) return courtTitle(court)
  return `${district} District · ${courtTitle(court)}`
}

export function caseCourtParts(c) {
  const { court, district } = splitCaseCourt(c)
  if (!court) return { district: '', court: '' }
  if (isHighCourt(court)) return { district: '', court }
  return {
    district: district && !isOwnDistrict(court, district) ? `${district} District` : '',
    court: courtTitle(court),
  }
}

export function courtDistrictLabel(court, district) {
  if (!court) return district || ''
  if (isHighCourt(court)) return court
  if (!district || isNamedAfter(court, district)) return courtTitle(court)
  return `${district} District Court · ${court}`
}