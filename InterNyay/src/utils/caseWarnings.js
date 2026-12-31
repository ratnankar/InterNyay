import { isClosedCase } from '../constants/data'
import { parseIsoDate } from './dateUtils'

function caseNoYear(caseNo) {
  const m = /\/\s*(\d{4})\s*$/.exec(String(caseNo || ''))
  return m ? Number(m[1]) : null
}

function cnrYear(cnr) {
  const s = String(cnr || '').replace(/[^A-Za-z0-9]/g, '')
  return /^[A-Za-z]{4}\d{12}$/.test(s) ? Number(s.slice(-4)) : null
}

export function caseWarnings(c, now = new Date()) {
  if (!c) return []
  const notes = []

  if (!isClosedCase(c) && c.nextHearing) {
    const d = parseIsoDate(c.nextHearing)
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    if (!Number.isNaN(d.getTime()) && d < today) {
      notes.push({
        key: 'hearing-overdue',
        text: 'The next hearing date has passed. Refresh it from eCourts, or set the next date in Edit Case.',
      })
    }
  }

  const noYear = caseNoYear(c.caseNo)
  const filedYear = c.filingDate ? Number(String(c.filingDate).slice(0, 4)) : null
  if (noYear && filedYear && (filedYear > noYear || noYear - filedYear > 1)) {
    notes.push({
      key: 'filing-year',
      text: `The filing date (${filedYear}) does not fit case number ${c.caseNo}. Check the filing date.`,
    })
  }

  const fromCnr = cnrYear(c.cnrNo)
  if (noYear && fromCnr && fromCnr !== noYear) {
    notes.push({
      key: 'cnr-year',
      text: `The CNR number is of ${fromCnr} but the case number is of ${noYear}. Check both.`,
    })
  }

  return notes
}
