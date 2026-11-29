import { describe, it, expect } from 'vitest'
import { addDays, buildCsv, daysOfMonth, initials, leadingBlanks, indexByAssociate, monthKeyOf, monthLabel, shiftMonth, statusInfo, summarize, weekdayOf } from './attendance'

describe('month helpers', () => {
  it('builds the key of a date', () => {
    expect(monthKeyOf(new Date(2026, 10, 28))).toBe('2026-11')
    expect(monthKeyOf(new Date(2026, 0, 1))).toBe('2026-01')
  })
  it('moves between months across a year end', () => {
    expect(shiftMonth('2026-11', 1)).toBe('2026-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
  it('lists every day of a month', () => {
    expect(daysOfMonth('2026-11')).toHaveLength(30)
    expect(daysOfMonth('2028-02')).toHaveLength(29)
    expect(daysOfMonth('2026-11')[0]).toBe('2026-11-01')
    expect(daysOfMonth('2026-11')[29]).toBe('2026-11-30')
  })
  it('names the month', () => {
    expect(monthLabel('2026-11')).toContain('2026')
  })
  it('finds the weekday without a timezone shift', () => {
    expect(weekdayOf('2026-11-29')).toBe(0)
    expect(weekdayOf('2026-11-28')).toBe(6)
  })
})

describe('statusInfo', () => {
  it('knows the four statuses and nothing else', () => {
    expect(statusInfo('HALF_DAY').short).toBe('H')
    expect(statusInfo('LATE')).toBeNull()
  })
})

describe('indexByAssociate', () => {
  it('groups records by associate and date', () => {
    const index = indexByAssociate([
      { associateId: 1, date: '2026-11-02', status: 'PRESENT' },
      { associateId: 1, date: '2026-11-03', status: 'ABSENT' },
      { associateId: 2, date: '2026-11-02', status: 'LEAVE' },
    ])
    expect(index.get(1).get('2026-11-03').status).toBe('ABSENT')
    expect(index.get(2).size).toBe(1)
    expect(indexByAssociate(null).size).toBe(0)
  })
})

describe('summarize', () => {
  it('counts each status', () => {
    const s = summarize([
      { status: 'PRESENT' }, { status: 'PRESENT' }, { status: 'HALF_DAY' }, { status: 'LEAVE' }, { status: 'ABSENT' },
    ])
    expect(s).toMatchObject({ present: 2, halfDay: 1, leave: 1, absent: 1, marked: 5 })
  })
  it('counts a half day as half and leaves leave out of the percentage', () => {
    expect(summarize([{ status: 'PRESENT' }, { status: 'HALF_DAY' }, { status: 'LEAVE' }]).percent).toBe(75)
    expect(summarize([{ status: 'PRESENT' }, { status: 'ABSENT' }]).percent).toBe(50)
  })
  it('has no percentage when nothing counts', () => {
    expect(summarize([]).percent).toBeNull()
    expect(summarize([{ status: 'LEAVE' }]).percent).toBeNull()
    expect(summarize(undefined).marked).toBe(0)
  })
  it('ignores unknown statuses', () => {
    expect(summarize([{ status: 'LATE' }]).marked).toBe(0)
  })
})

describe('addDays', () => {
  it('moves across month and year ends', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('initials', () => {
  it('uses the first and last name', () => {
    expect(initials('Ravi Kumar Singh')).toBe('RS')
    expect(initials('meena')).toBe('ME')
    expect(initials('  ')).toBe('?')
  })
})

describe('leadingBlanks', () => {
  it('gives the weekday the month starts on', () => {
    expect(leadingBlanks('2026-11')).toBe(0)
    expect(leadingBlanks('2026-12')).toBe(2)
  })
})

describe('buildCsv', () => {
  it('writes one row per associate with codes and totals', () => {
    const team = [{ id: 1, name: 'Asha, Jr' }]
    const index = indexByAssociate([
      { associateId: 1, date: '2026-02-01', status: 'PRESENT' },
      { associateId: 1, date: '2026-02-02', status: 'ABSENT' },
    ])
    const lines = buildCsv('2026-02', team, index).split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0].startsWith('Associate,1,2,3')).toBe(true)
    expect(lines[0].endsWith('Present,Half day,Leave,Absent,Attendance %')).toBe(true)
    expect(lines[1].startsWith('"Asha, Jr",P,A,')).toBe(true)
    expect(lines[1].endsWith(',1,0,0,1,50')).toBe(true)
  })
})
