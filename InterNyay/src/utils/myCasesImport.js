import { ecourtsImport } from '../services/api'

const CNR = /^[A-Z0-9]{16}$/

export const IMPORT_CATEGORIES = [
  { key: 'bail',      label: 'Bail',                         test: t => /^(bail|ba$)/.test(t) },
  { key: 'ni',        label: 'Cheque Bounce (NI Act)',       test: t => /(ni act|^nact$|^cc ni)/.test(t) },
  { key: 'sessions',  label: 'Sessions Cases',               test: t => t === 'sc' },
  { key: 'appeal',    label: 'Criminal Appeals & Revisions', test: t => /^(ca|cr rev|cr criminal revision|criminal revision)$/.test(t) },
  { key: 'police',    label: 'Criminal - Police Cases',      test: t => /^(cr cases?|cri case|cr case)$/.test(t) },
  { key: 'complaint', label: 'Criminal - Complaint Cases',   test: t => /^(ct cases?)$/.test(t) },
  { key: 'family',    label: 'Family & Matrimonial',         test: t => /^(hma|muslim law|mt cases?)$/.test(t) },
  { key: 'execution', label: 'Execution',                    test: t => /^ex( |$)/.test(t) },
  { key: 'accident',  label: 'Motor Accident Claims',        test: t => /^mac[tp]$/.test(t) },
  { key: 'civil',     label: 'Civil Suits',                  test: t => /^(cs|civil suit|original civil suits|arbtn)( |$)/.test(t) || /^cs\b/.test(t) },
  { key: 'crmisc',    label: 'Criminal - Miscellaneous',     test: t => /(crm|misc crl|criminal misc|warrant or summons|^mc$|^chi$|^cha$|^remp$|^coma$)/.test(t) },
  { key: 'civilmisc', label: 'Civil - Miscellaneous',        test: t => /(misc dj|misc civ|succ court|^pc$)/.test(t) },
  { key: 'other',     label: 'Other',                        test: () => true },
]

const normalType = t => String(t || '').toLowerCase().replace(/\./g, ' ').replace(/\s+/g, ' ').trim()

function categoryOf(typeName, courtName = '') {
  const t = normalType(typeName)
  const hit = IMPORT_CATEGORIES.find(c => c.key !== 'other' && c.test(t))
  if (hit) return hit.key

  const court = String(courtName).toLowerCase()
  if (court.includes('family')) return 'family'
  if (court.includes('criminal') || court.includes('magistrate')) return 'crmisc'
  return 'other'
}

export const categoryLabel = key => IMPORT_CATEGORIES.find(c => c.key === key)?.label || 'Other'

function openJson(text) {
  let value = String(text || '').replace(/^\uFEFF/, '').trim()
  for (let i = 0; i < 4 && typeof value === 'string'; i++) value = JSON.parse(value)
  return value
}

const text = v => (v == null ? '' : String(v).trim())

function toItem(raw) {
  const cnr = text(raw?.cino).toUpperCase()
  if (!CNR.test(cnr)) return null

  const regNo = text(raw.reg_no)
  const regYear = text(raw.reg_year)

  return {
    cnr,
    type: text(raw.type_name),
    category: categoryOf(raw.type_name, raw.establishment_name),
    caseNo: regNo && regNo !== '0' ? `${regNo}${regYear && regYear !== '0' ? `/${regYear}` : ''}` : '',
    petitioner: text(raw.petparty_name),
    respondent: text(raw.resparty_name),
    court: text(raw.establishment_name),
    room: text(raw.court_no_desg_name),
    district: text(raw.district_name),
    state: text(raw.state_name),
    nextDate: text(raw.date_next_list),
    decisionDate: text(raw.date_of_decision),
    disposal: text(raw.disp_name),
    purpose: text(raw.purpose_name),
    pending: !text(raw.date_of_decision),
  }
}

export function parseMyCases(fileText) {
  let list
  try {
    list = openJson(fileText)
  } catch {
    throw new Error('This is not a My Cases file from eCourts. Download it again and upload the .txt file.')
  }

  if (!Array.isArray(list)) throw new Error('No cases were found in this file.')

  const seen = new Set()
  const items = []
  for (const entry of list) {
    let raw = entry
    if (typeof raw === 'string') { try { raw = JSON.parse(raw) } catch { continue } }
    const item = toItem(raw)
    if (!item || seen.has(item.cnr)) continue
    seen.add(item.cnr)
    items.push(item)
  }

  if (items.length === 0) throw new Error('No cases with a CNR number were found in this file.')
  return items
}

const KEY = 'internyay.myCasesImport'

function activeUserId() {
  try {
    const id = JSON.parse(localStorage.getItem('internyay_user') || 'null')?.id
    return id == null ? '' : String(id)
  } catch { return '' }
}

function keyFor(userId) {
  return `${KEY}.${userId}`
}

export function saveImported(items, userId = activeUserId()) {
  if (!userId) return
  try { sessionStorage.setItem(keyFor(userId), JSON.stringify(items)) } catch {}
}

export function loadImported(userId = activeUserId()) {
  try { sessionStorage.removeItem(KEY) } catch {}
  if (!userId) return null
  try {
    const items = JSON.parse(sessionStorage.getItem(keyFor(userId)) || 'null')
    return Array.isArray(items) && items.length ? items : null
  } catch { return null }
}

export function clearImported(userId = activeUserId()) {
  try {
    sessionStorage.removeItem(KEY)
    if (userId) sessionStorage.removeItem(keyFor(userId))
  } catch {}
}

export async function fetchImported() {
  try {
    const res = await ecourtsImport.get()
    return Array.isArray(res?.items) && res.items.length ? res.items : null
  } catch { return null }
}

export async function uploadImported(items) {
  try { await ecourtsImport.save(items, Date.now()) } catch {}
}

export async function forgetImported(userId = activeUserId()) {
  clearImported(userId)
  try { await ecourtsImport.clear() } catch {}
}

