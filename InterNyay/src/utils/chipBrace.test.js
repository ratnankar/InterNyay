import { describe, expect, it } from 'vitest'
import { braceLayout } from './chipBrace'

describe('chip brace', () => {
  it('points at the parent chip and spans the sub chips', () => {
    const path = braceLayout({ width: 600, parent: 300, start: 150, end: 450 })
    expect(path.startsWith('M150 13')).toBe(true)
    expect(path).toContain('Q300 7 300 1')
    expect(path.endsWith('450 13')).toBe(true)
  })

  it('stays inside its own width', () => {
    const path = braceLayout({ width: 300, parent: 280, start: -40, end: 500 })
    expect(path.startsWith('M1 13')).toBe(true)
    expect(path.endsWith('299 13')).toBe(true)
  })
})
