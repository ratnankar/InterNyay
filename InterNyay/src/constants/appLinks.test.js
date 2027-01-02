import { describe, expect, it } from 'vitest'
import { MOBILE_APPS, appDownloads, linkError, withLinks } from './appLinks'

describe('withLinks', () => {
  it('uses the saved links, including cleared ones', () => {
    const merged = withLinks(MOBILE_APPS, [{ appId: 'calendar', playStore: 'https://play.google.com/x', appStore: '', apk: '' }])
    expect(merged[1].links).toEqual({ playStore: 'https://play.google.com/x', appStore: '', apk: '' })
    expect(appDownloads(merged[1]).links.map(l => l.href)).toEqual(['https://play.google.com/x'])
  })

  it('shows neither buttons nor "coming soon" until the saved links arrive', () => {
    for (const app of [...withLinks(MOBILE_APPS, null), ...withLinks(MOBILE_APPS, [])]) {
      expect(appDownloads(app)).toEqual({ links: [], waiting: [] })
    }
  })
})

describe('linkError', () => {
  it('accepts an empty value or a full https address', () => {
    expect(linkError('  ')).toBe('')
    expect(linkError(' https://drive.google.com/file/d/abc/view?usp=sharing ')).toBe('')
  })

  it('refuses anything else', () => {
    for (const value of ['http://example.com', 'javascript:alert(1)', 'example.com', 'https://', 'https://a b']) {
      expect(linkError(value)).not.toBe('')
    }
  })
})
