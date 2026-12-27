import { caseCourtParts, roomLabel } from '../constants/courts'
import { caseClientNames } from './caseClients'
import { formatDisplayDate } from './dateUtils'

const date = v => (v ? formatDisplayDate(v) : '')

// One shareable line. off: true means it starts unticked (personal details)
const field = (label, value, off = false) => ({ label, value: value == null ? '' : String(value).trim(), off })

// Details of a case that can be shared (fees are never included)
export function caseShareFields(c) {
  const { district, court } = caseCourtParts(c)
  return [
    field('Case', c.title),
    field('Case No', c.caseNo),
    field('CNR No', c.cnrNo),
    field('Next Hearing', date(c.nextHearing)),
    field('Court', court),
    field('District', district),
    field('Court No', c.courtNo),
    field('Building', roomLabel(c)),
    field('Judge', c.judgeName),
    field('Status', c.status),
    field('Case Stage', c.caseStage),
    field('Case Type', c.caseType),
    field('Filing Date', date(c.filingDate)),
    field('First Hearing', date(c.firstHearingDate)),
    field('Relief Sought', c.reliefSought),
    field('Acts and Sections', c.actsSections),
    field('FIR No', c.firNo),
    field('FIR Section', c.firSection),
    field('Police Station', c.policeStation),
    field('File No', c.fileNo, true),
    field('Client', caseClientNames(c).filter(n => n !== 'Unknown').join(', '), true),
    field('Opposite Party', c.opposingParty, true),
  ].filter(f => f.value)
}

// Details of a miscellaneous application that can be shared
export function miscShareFields(a) {
  return [
    field('Application', a.applicationType),
    field('Case', a.caseTitle),
    field('Case No', a.caseNo),
    field('CNR No', a.cnrNo),
    field('Next Hearing', date(a.hearingDate)),
    field('Court', a.court),
    field('District', a.district),
    field('Court No', a.courtNo),
    field('Filing Date', date(a.filingDate)),
    field('Status', [a.status, a.disposalOutcome].filter(Boolean).join(' — ')),
    field('Client', a.clientName, true),
  ].filter(f => f.value)
}

// Sections of the shared message, in order. "Case" / "Application" form the heading
const SECTIONS = [
  ['📅 Hearing', ['Next Hearing', 'Status', 'Case Stage', 'First Hearing']],
  ['📁 Case details', ['Case No', 'CNR No', 'File No', 'Case Type', 'Filing Date', 'Relief Sought']],
  ['🏛️ Court', ['Court', 'District', 'Court No', 'Building', 'Judge']],
  ['👥 Parties', ['Client', 'Opposite Party']],
  ['📜 FIR and law', ['FIR No', 'FIR Section', 'Police Station', 'Acts and Sections']],
]

// The message for the ticked fields. bold: WhatsApp's *bold* marks (email and others get plain text)
export function shareMessage(fields, { bold = false } = {}) {
  const strong = s => (bold ? `*${s}*` : s)
  const byLabel = new Map(fields.map(f => [f.label, f.value]))

  const heading = ['Application', 'Case'].filter(l => byLabel.has(l))
    .map(l => `${l === 'Case' ? '⚖️' : '📝'} ${strong(byLabel.get(l))}`)
  const blocks = heading.length ? [heading.join('\n')] : []

  SECTIONS.forEach(([name, labels]) => {
    const lines = labels.filter(l => byLabel.has(l)).map(l =>
      `${l}: ${l === 'Next Hearing' ? strong(byLabel.get(l)) : byLabel.get(l)}`)
    if (lines.length) blocks.push([strong(name), ...lines].join('\n'))
  })

  return blocks.join('\n\n')
}

// Ticked details are remembered in this browser and used for every later share
const STORAGE_KEY = 'internyay_share_fields'

export function loadShareChoices() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}
  } catch {
    return {}
  }
}

export function saveShareChoices(choices) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choices))
  } catch { /* storage unavailable: the choice lasts only while the window is open */ }
}
