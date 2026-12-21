import { describe, expect, it } from 'vitest'
import { hearingDateProblem } from './dateUtils'

describe('hearingDateProblem', () => {
  it('accepts a day when there is nothing to check', () => {
    expect(hearingDateProblem('2026-10-19')).toBe('')
  })

  it('refuses a full day using the check it is given', () => {
    const full = ds => (ds === '2026-10-19' ? 'This date already has 2 hearings, the daily limit' : '')
    expect(hearingDateProblem('2026-10-19', full)).toMatch(/daily limit/)
    expect(hearingDateProblem('2026-10-20', full)).toBe('')
  })

  it('says nothing for an empty date', () => {
    expect(hearingDateProblem('', () => 'full')).toBe('')
  })
})
