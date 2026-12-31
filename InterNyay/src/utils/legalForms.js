import { fillFormPath } from '../routes/paths'
import { pad2 } from './text'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DEFAULT_DATE_FORMAT = 'dd/mm/yyyy'

function parseDate(text) {
  const t = String(text ?? '').trim()
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/)
  if (m) return { y: +m[1], m: +m[2], d: +m[3] }
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  if (m) return { y: +m[3], m: +m[2], d: +m[1] }
  return null
}

function formatDate({ y, m, d }, format = DEFAULT_DATE_FORMAT) {
  const dd = pad2(d), mm = pad2(m)
  switch (format) {
    case 'dd-mm-yyyy': return `${dd}-${mm}-${y}`
    case 'dd.mm.yyyy': return `${dd}.${mm}.${y}`
    case 'dd MMM yyyy': return `${dd} ${MONTHS[m - 1].slice(0, 3)} ${y}`
    case 'dd MMMM yyyy': return `${dd} ${MONTHS[m - 1]} ${y}`
    case 'yyyy-mm-dd': return `${y}-${mm}-${dd}`
    case 'mm/dd/yyyy': return `${mm}/${dd}/${y}`
    default: return `${dd}/${mm}/${y}`
  }
}

const todayText = (format) => {
  const d = new Date()
  return formatDate({ y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }, format)
}

export function getFormFields(form) {
  if (!form || !form.fieldConfig) return []
  if (Array.isArray(form.fieldConfig)) return form.fieldConfig
  try {
    const parsed = JSON.parse(form.fieldConfig)
    return Array.isArray(parsed) ? parsed : []
  } catch (e) {
    console.error('Invalid fieldConfig:', form.name, e)
    return []
  }
}

function allClientNames(caseObj) {
  if (!caseObj) return ''
  return [caseObj.clientName, ...(caseObj.additionalClients || []).map(x => x?.name)]
    .filter(n => n && String(n).trim() !== '')
    .join(' & ')
}

export function buildFillValues(form, caseObj) {
  const values = {}
  getFormFields(form).forEach(field => {
    const source = field.autoFill
    if (!source) return
    if (source === 'today') { values[field.name] = todayText(field.type === 'date' ? field.dateFormat : undefined); return }
    const [kind, prop] = source.split('.')
    let v
    if (kind === 'case' && prop === 'clientName') v = allClientNames(caseObj)
    else if (kind === 'case') v = caseObj?.[prop]
    else if (kind === 'client' && prop === 'name') v = caseObj?.clientName
    if (v != null && String(v).trim() !== '') {
      let text = String(v)
      if (field.type === 'date') {
        const parsed = parseDate(text)
        if (parsed) text = formatDate(parsed, field.dateFormat)
      }
      values[field.name] = text
    }
  })
  return values
}

export function fillWindowUrl(formId, caseId) {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '')
  return `${window.location.origin}${base}${fillFormPath(formId, caseId)}`
}
