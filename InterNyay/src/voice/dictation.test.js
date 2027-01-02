import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDictation } from './dictation'
import { resolveModel } from './models'
import { createTranscript } from './transcript'

const BASE = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/'
const words = (...list) => list.map(text => ({ text }))
const entries = [
  { languages: ['hi', 'mr'], model: `${BASE}models/hi-10.gz`, version: 10 },
  { languages: ['hi'], model: `${BASE}models/hi-11.gz`, version: 11 },
  { languages: ['en'], model: `${BASE}models/en.gz`, version: 10 },
  { languages: ['silero-vad'], model: `${BASE}models/vad.gz`, version: 10 },
  { languages: ['ta'], model: 'https://example.com/ta.gz', version: 10 },
]

describe('voice models', () => {
  it('takes the newest file the library can read', () => {
    expect(resolveModel(entries, 10, 'hi')).toBe(`${BASE}models/hi-10.gz`)
    expect(resolveModel(entries, 11, 'hi')).toBe(`${BASE}models/hi-11.gz`)
    expect(resolveModel(entries, 9, 'hi')).toBe(null)
  })

  it('ignores files from another address', () => {
    expect(resolveModel(entries, 10, 'ta')).toBe(null)
  })
})

describe('voice transcript', () => {
  it('replaces partial words and keeps committed ones', () => {
    const transcript = createTranscript()
    expect(transcript.apply([{ type: 'partial', open: words('Show'), tail: words('my') }]).text).toBe('Show my')
    expect(transcript.apply([{ type: 'commit', words: words('Show', 'my', 'cases...') }, { type: 'partial', open: [], tail: [] }]).text).toBe('Show my cases')
    expect(transcript.apply([{ type: 'eou', p: 0.9 }])).toEqual({ text: 'Show my cases', ended: true })
  })

  it('joins words marked as one', () => {
    expect(createTranscript().apply([{ type: 'commit', words: [{ text: 'Court' }, { text: '?', join: true }] }]).text).toBe('Court?')
  })
})

describe('voice dictation', () => {
  let engine
  let states
  let text
  let dictation

  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => entries })))
    engine = { version: () => 10, start: vi.fn(), stop: vi.fn(), cancel: vi.fn() }
    states = []
    text = ''
    dictation = createDictation({ engine, onText: value => { text = value }, onState: state => states.push(state) })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const last = () => states[states.length - 1]
  const result = (id, events) => dictation.handle({ id, type: 'result', json: JSON.stringify(events) })
  const start = async () => {
    await dictation.start('en-IN')
    return engine.start.mock.calls.at(-1)[0]
  }

  it('sends the chosen model to the engine', async () => {
    await dictation.start('hi-IN')
    expect(engine.start).toHaveBeenCalledWith(1, 'hi', `${BASE}models/hi-10.gz`, `${BASE}models/vad.gz`)
  })

  it('stops by itself at the end of a sentence', async () => {
    const id = await start()
    dictation.handle({ id, type: 'listening' })
    result(id, [{ type: 'commit', words: words('Hello') }, { type: 'eou', p: 0.8 }])
    expect(text).toBe('Hello')
    expect(engine.stop).toHaveBeenCalledTimes(1)
    dictation.handle({ id, type: 'done' })
    expect(last()).toEqual({ listening: false, status: '', error: '' })
  })

  it('says so when nothing is heard', async () => {
    const id = await start()
    dictation.handle({ id, type: 'listening' })
    vi.advanceTimersByTime(8000)
    expect(engine.cancel).toHaveBeenCalled()
    expect(last().error).toMatch('did not hear')
  })

  it('shows the download and cancels on a second tap', async () => {
    const id = await start()
    dictation.handle({ id, type: 'progress', fraction: 0.45 })
    expect(last().status).toMatch('English voice (about 33 MB, once)… 45%')
    dictation.stop()
    expect(engine.cancel).toHaveBeenCalled()
    expect(last().listening).toBe(false)
  })

  it('ignores events from an earlier run', async () => {
    const id = await start()
    dictation.cancel()
    await start()
    result(id, [{ type: 'commit', words: words('Old') }])
    expect(text).toBe('')
  })

  it('explains a failed download', async () => {
    fetch.mockRejectedValue(new TypeError('offline'))
    await dictation.start('en-IN')
    expect(last().error).toMatch('internet connection')
  })
})
