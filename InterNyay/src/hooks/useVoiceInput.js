import { useCallback, useEffect, useRef, useState } from 'react'

export const VOICE_LANGUAGES = [
  { code: 'en-IN', label: 'English' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)' },
  { code: 'bn-IN', label: 'বাংলা (Bengali)' },
  { code: 'mr-IN', label: 'मराठी (Marathi)' },
  { code: 'gu-IN', label: 'ગુજરાતી (Gujarati)' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)' },
  { code: 'ml-IN', label: 'മലയാളം (Malayalam)' },
  { code: 'ur-IN', label: 'اردو (Urdu)' },
]

const LANG_KEY = 'internyay.voiceLang'
const DEFAULT_LANG = 'en-IN'

function loadLang() {
  try {
    const saved = window.localStorage.getItem(LANG_KEY)
    if (VOICE_LANGUAGES.some(l => l.code === saved)) return saved
  } catch {}
  return DEFAULT_LANG
}

function describeError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
    case 'NotAllowedError': return 'Microphone access is blocked. Allow the microphone for this site in the browser settings.'
    case 'no-speech': return 'I did not hear anything. Tap the mic and try again.'
    case 'audio-capture':
    case 'NotFoundError': return 'No microphone was found.'
    case 'network': return 'Voice needs an internet connection. Please try again.'
    case 'language-not-supported': return 'This browser cannot listen in that language. Pick another language.'
    default: return 'Voice input stopped. Please try again.'
  }
}

export default function useVoiceInput(onText) {
  const Recognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null
  const secure = typeof window === 'undefined' || window.isSecureContext !== false

  const [lang, setLangState] = useState(loadLang)
  const supported = secure && !!Recognition

  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')

  const recognitionRef = useRef(null)
  const onTextRef = useRef(onText)
  useEffect(() => { onTextRef.current = onText }, [onText])

  const startRecognition = useCallback(() => {
    if (!Recognition || recognitionRef.current) return
    const rec = new Recognition()
    rec.lang = lang
    rec.interimResults = true
    rec.continuous = false
    rec.maxAlternatives = 1
    rec.onstart = () => setListening(true)
    rec.onresult = e => {
      let text = ''
      for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript
      onTextRef.current?.(text.trim())
    }
    rec.onerror = e => { if (e.error !== 'aborted') setError(describeError(e.error)) }
    rec.onend = () => { recognitionRef.current = null; setListening(false) }
    recognitionRef.current = rec
    try { rec.start() } catch { recognitionRef.current = null; setError(describeError('')) }
  }, [Recognition, lang])

  const start = useCallback(() => {
    setError('')
    startRecognition()
  }, [startRecognition])

  const stop = useCallback(() => {
    try { recognitionRef.current?.stop() } catch {}
  }, [])

  const cancel = useCallback(() => {
    try { recognitionRef.current?.abort() } catch {}
    setListening(false)
  }, [])

  const toggle = useCallback(() => {
    if (listening) stop()
    else start()
  }, [listening, start, stop])

  const setLang = useCallback(code => {
    if (!VOICE_LANGUAGES.some(l => l.code === code)) return
    cancel()
    setLangState(code)
    setError('')
    try { window.localStorage.setItem(LANG_KEY, code) } catch {}
  }, [cancel])

  useEffect(() => cancel, [cancel])

  return { supported, listening, error, lang, setLang, toggle, cancel }
}
