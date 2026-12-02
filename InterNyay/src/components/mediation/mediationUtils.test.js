import { describe, expect, it } from 'vitest'
import {
  formatDateTime, formatTime, isDateReached, mediationAccent, mediationStatusText, validateUpdate,
} from './mediationUtils'

describe('formatTime', () => {
  it('writes a 24 hour time as 12 hour text', () => {
    expect(formatTime('00:05')).toBe('12:05 AM')
    expect(formatTime('09:30')).toBe('9:30 AM')
    expect(formatTime('12:00')).toBe('12:00 PM')
    expect(formatTime('15:45:00')).toBe('3:45 PM')
  })

  it('ignores a missing or broken time', () => {
    expect(formatTime('')).toBe('')
    expect(formatTime(null)).toBe('')
    expect(formatTime('25:00')).toBe('')
    expect(formatTime('noon')).toBe('')
  })
})

describe('formatDateTime', () => {
  it('shows the date alone when there is no time', () => {
    expect(formatDateTime('2026-12-05', '')).toBe('5 Dec 2026')
  })

  it('adds the time after the date', () => {
    expect(formatDateTime('2026-12-05', '10:30')).toBe('5 Dec 2026, 10:30 AM')
  })

  it('is empty without a date', () => {
    expect(formatDateTime('', '10:30')).toBe('')
  })
})

describe('status', () => {
  it('shows the outcome of a disposed off mediation', () => {
    expect(mediationStatusText({ status: 'Disposed Off', disposalOutcome: 'Settled' })).toBe('Disposed Off - Settled')
    expect(mediationStatusText({ status: 'Pending' })).toBe('Pending')
    expect(mediationStatusText(null)).toBe('Pending')
  })

  it('picks the card accent from the outcome', () => {
    expect(mediationAccent({ status: 'Pending' })).toBe('pending')
    expect(mediationAccent({ status: 'Disposed Off', disposalOutcome: 'Failed' })).toBe('failed')
    expect(mediationAccent({ status: 'Disposed Off' })).toBe('disposed')
  })
})

describe('isDateReached', () => {
  it('is true on the day and after it, and when there is no date', () => {
    expect(isDateReached('2026-12-01', '2026-12-01')).toBe(true)
    expect(isDateReached('2026-11-30', '2026-12-01')).toBe(true)
    expect(isDateReached('2026-12-02', '2026-12-01')).toBe(false)
    expect(isDateReached(null, '2026-12-01')).toBe(true)
  })
})

describe('validateUpdate', () => {
  const base = { hasHeld: true, mediatorName: '', nextDate: '', nextTime: '', note: '' }

  it('needs at least one value', () => {
    expect(validateUpdate(base, '2026-12-01')).toMatch(/mediator name/)
    expect(validateUpdate({ ...base, hasHeld: false }, null)).toBe('Choose the next date')
  })

  it('accepts a mediator name alone', () => {
    expect(validateUpdate({ ...base, mediatorName: 'Adv. Rao' }, '2026-12-01')).toBe('')
  })

  it('wants the date and the time together', () => {
    expect(validateUpdate({ ...base, nextDate: '2026-12-10' }, '2026-12-01')).toMatch(/time/)
    expect(validateUpdate({ ...base, nextTime: '10:00' }, '2026-12-01')).toMatch(/date/)
  })

  it('wants the next date after the mediation date', () => {
    expect(validateUpdate({ ...base, nextDate: '2026-12-01', nextTime: '10:00' }, '2026-12-01')).toMatch(/after/)
    expect(validateUpdate({ ...base, nextDate: '2026-12-02', nextTime: '10:00' }, '2026-12-01')).toBe('')
  })
})
