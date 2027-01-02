const BASE = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/'
const CACHE_KEY = 'internyay.voiceModels'
const DAY = 24 * 60 * 60 * 1000

export const VOICE_LANGUAGES = [
  { code: 'en-IN', label: 'English', name: 'English', size: 33 },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)', name: 'Hindi', size: 32 },
  { code: 'pa-IN', label: 'ਪੰਜਾਬੀ (Punjabi)', name: 'Punjabi', size: 38 },
  { code: 'bn-IN', label: 'বাংলা (Bengali)', name: 'Bengali', size: 36 },
  { code: 'mr-IN', label: 'मराठी (Marathi)', name: 'Marathi', size: 32 },
  { code: 'gu-IN', label: 'ગુજરાતી (Gujarati)', name: 'Gujarati', size: 38 },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)', name: 'Tamil', size: 39 },
  { code: 'te-IN', label: 'తెలుగు (Telugu)', name: 'Telugu', size: 39 },
  { code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)', name: 'Kannada', size: 39 },
  { code: 'ml-IN', label: 'മലയാളം (Malayalam)', name: 'Malayalam', size: 39 },
  { code: 'ur-IN', label: 'اردو (Urdu)', name: 'Urdu', size: 32 },
]

export const recognitionCode = code => code.split('-')[0]

const same = (a, b) => a.toLowerCase().replace(/_/g, '-') === b.toLowerCase().replace(/_/g, '-')

export function resolveModel(entries, version, code) {
  let best = null
  for (const entry of entries) {
    if (entry.version > version || !entry.model?.startsWith(BASE) || !entry.languages?.some(item => same(item, code))) continue
    if (!best || entry.version > best.version) best = entry
  }
  return best?.model || null
}

function remember(entries) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), entries })) } catch {}
}

function cached() {
  try {
    const value = JSON.parse(localStorage.getItem(CACHE_KEY))
    return Array.isArray(value?.entries) ? value : null
  } catch {
    return null
  }
}

async function modelList() {
  const saved = cached()
  if (saved && Date.now() - saved.at < DAY) return saved.entries
  try {
    const response = await fetch(`${BASE}models.json`)
    if (!response.ok) throw new Error('network')
    const entries = await response.json()
    if (!Array.isArray(entries)) throw new Error('network')
    remember(entries)
    return entries
  } catch (error) {
    if (saved) return saved.entries
    throw error
  }
}

export async function voiceFiles(version, code) {
  const entries = await modelList()
  const asr = resolveModel(entries, version, code)
  const vad = resolveModel(entries, version, 'silero-vad')
  if (!asr || !vad) throw new Error('language')
  return { asr, vad }
}
