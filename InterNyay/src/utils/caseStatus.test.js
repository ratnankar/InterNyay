import { describe, expect, it } from 'vitest'
import { disposalGroupOf, disposalOutcomeOf } from './caseStatus'

const decided = disposalNature => ({ status: 'Decided', disposalNature })

describe('disposal grouping', () => {
  it.each([
    ['Contested--ACQUITTED', 'Acquitted'],
    ['Contested--CONVICTED', 'Convicted'],
    ['Uncontested--Compounded and acquitted', 'Compounded'],
    ['Contested--DISCHARGED', 'Discharged'],
    ['Uncontested--SETTLED IN LOK ADALAT', 'Settled'],
    ['Uncontested--DISMISSED IN DEFAULT', 'Dismissed'],
    ['Contested--ALLOWED', 'Allowed'],
    ['Uncontested--DISPOSED', 'Disposed']
  ])('reads %s as %s', (nature, group) => {
    expect(disposalGroupOf(decided(nature))).toBe(group)
  })

  it('keeps a case without a nature visible', () => {
    expect(disposalGroupOf(decided(''))).toBe('Not recorded')
    expect(disposalOutcomeOf(decided(''))).toBe('')
  })

  it('ignores cases that are not decided', () => {
    expect(disposalGroupOf({ status: 'Pending' })).toBe('')
  })
})
