import { useCallback, useEffect, useRef, useState } from 'react'
import { IDLE, createDictation } from '../voice/dictation'
import { available, createEngine } from '../voice/engine'
import { VOICE_LANGUAGES } from '../voice/models'

export { VOICE_LANGUAGES }

const LANG_KEY = 'internyay.voiceLang'
const DEFAULT_LANG = 'en-IN'

function loadLang() {
  try {
    const saved = window.localStorage.getItem(LANG_KEY)
    if (VOICE_LANGUAGES.some(l => l.code === saved)) return saved
  } catch {}
  return DEFAULT_LANG
}

export default function useVoiceInput(onText) {
  const [lang, setLangState] = useState(loadLang)
  const [supported] = useState(available)
  const [state, setState] = useState(IDLE)
  const latest = useRef(onText)
  const session = useRef(null)
  useEffect(() => { latest.current = onText }, [onText])

  useEffect(() => {
    if (!supported) return undefined
    const engine = createEngine()
    const dictation = createDictation({ engine, onText: text => latest.current?.(text), onState: setState })
    const events = engine.subscribe(dictation.handle)
    const hidden = () => { if (document.hidden) dictation.cancel() }
    document.addEventListener('visibilitychange', hidden)
    session.current = dictation
    return () => {
      dictation.cancel()
      events.remove()
      document.removeEventListener('visibilitychange', hidden)
      session.current = null
    }
  }, [supported])

  const cancel = useCallback(() => { session.current?.cancel() }, [])

  const toggle = useCallback(() => {
    const dictation = session.current
    if (!dictation) return
    if (dictation.active()) dictation.stop()
    else dictation.start(lang)
  }, [lang])

  const setLang = useCallback(code => {
    if (!VOICE_LANGUAGES.some(l => l.code === code)) return
    cancel()
    setLangState(code)
    try { window.localStorage.setItem(LANG_KEY, code) } catch {}
  }, [cancel])

  return { supported, ...state, lang, setLang, toggle, cancel }
}
