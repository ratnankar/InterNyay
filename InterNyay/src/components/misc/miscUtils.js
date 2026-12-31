import { MISC_APPLICATION_CHOICES, MISC_DISPOSED, MISC_TYPE_MANUAL } from '../../constants/data'

export const APPLICATION_CHOICES = MISC_APPLICATION_CHOICES

const MISC_HEARING_LABEL = 'Misc. Application'

const MISC_HEARING_LINE = /^\s*misc\.?\s*application\s*:\s*(.+?)\s*$/i

export function splitHearingNotes(notes) {
  const plain = []
  const applications = []
  String(notes || '').split('\n').forEach(line => {
    const match = line.match(MISC_HEARING_LINE)
    if (match) applications.push(match[1])
    else plain.push(line)
  })
  return { note: plain.join('\n').trim(), applications }
}

export function isMiscOnlyHearing(h) {
  const { note, applications } = splitHearingNotes(h?.notes)
  return applications.length > 0 && !note && !h?.orderDocId && !h?.outcome
}

export function joinHearingNotes(note, applications) {
  return [String(note || '').trim(), ...applications.map(name => `${MISC_HEARING_LABEL}: ${name}`)]
    .filter(Boolean)
    .join('\n')
}

export function resolveApplicationType(choice, custom) {
  return choice === MISC_TYPE_MANUAL ? String(custom || '').trim() : String(choice || '').trim()
}

export function splitApplicationType(type) {
  const name = String(type || '').trim()
  if (APPLICATION_CHOICES.includes(name) && name !== MISC_TYPE_MANUAL) return { choice: name, custom: '' }
  return { choice: MISC_TYPE_MANUAL, custom: name }
}

export const isValidCnr = value => /^[A-Za-z0-9]{16}$/.test(String(value || '').replace(/[\s-]/g, ''))

export const isMiscCaseNo = caseNo => /(^|[^A-Za-z])MISC([^A-Za-z]|$)/i.test(String(caseNo || ''))

export const isDisposed = app => app?.status === MISC_DISPOSED

export const statusText = app => (isDisposed(app) && app.disposalOutcome ? `${app.status} - ${app.disposalOutcome}` : (app?.status || 'Pending'))

export const statusSlug = status => String(status || 'Pending').toLowerCase().replace(/[^a-z0-9]+/g, '-')

export function docIcon(name) {
  const ext = String(name || '').split('.').pop().toLowerCase()
  if (ext === 'pdf') return 'pdf'
  if (['doc', 'docx'].includes(ext)) return 'word'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'sheet'
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return 'image'
  return 'file'
}
