import { VOICE_LANGUAGES, recognitionCode, voiceFiles } from './models'
import { createTranscript } from './transcript'

const SILENCE = 8000
const AFTER_SPEECH = 3500
export const IDLE = { listening: false, status: '', error: '' }

const NOTHING_HEARD = 'I did not hear anything. Tap the mic and try again.'
const FAILED = 'Voice input stopped. Please try again.'
const PROBLEMS = {
  'audio-capture': 'The microphone is not available. Close other apps using it and try again.',
  network: 'Could not download the voice files. Check your internet connection and try again.',
  language: 'Voice input is not available in this language.',
  model: 'The voice files could not be opened. Tap the mic to download them again.',
  space: 'Not enough free space to download the voice files.',
}

export function createDictation({ engine, onText, onState }) {
  let run = null
  let count = 0

  const clear = () => clearTimeout(run?.timer)

  const end = error => {
    clear()
    run = null
    onState({ ...IDLE, error: error || '' })
  }

  const show = status => onState({ listening: true, status, error: '' })

  const stop = () => {
    if (!run) return
    if (!run.live) {
      cancel()
      return
    }
    run.stopping = true
    clear()
    engine.stop()
  }

  const cancel = () => {
    if (run) {
      clear()
      run = null
      engine.cancel()
    }
    onState(IDLE)
  }

  const wait = (time, action) => {
    clear()
    run.timer = setTimeout(action, time)
  }

  return {
    stop,
    cancel,
    active: () => !!run,
    recording: () => !!run?.live,
    async start(lang) {
      cancel()
      const current = { id: ++count, language: VOICE_LANGUAGES.find(item => item.code === lang) || VOICE_LANGUAGES[0], transcript: createTranscript(), text: '' }
      run = current
      show('Getting voice ready…')
      engine.prepare?.()
      try {
        const version = await engine.version()
        if (run !== current) return
        const files = await voiceFiles(version, recognitionCode(current.language.code))
        if (run !== current) return
        await engine.start(current.id, recognitionCode(current.language.code), files.asr, files.vad)
      } catch (error) {
        if (run !== current) return
        engine.cancel()
        end(PROBLEMS[error.message] || error.friendly || PROBLEMS.network)
      }
    },
    handle(event) {
      if (!run || event.id !== run.id) return
      if (event.type === 'progress') {
        const percent = event.fraction >= 0 ? ` ${Math.round(event.fraction * 100)}%` : ''
        show(`Downloading the ${run.language.name} voice (about ${run.language.size} MB, once)…${percent}`)
      } else if (event.type === 'listening') {
        run.live = true
        show('Listening… speak now')
        wait(SILENCE, () => {
          engine.cancel()
          end(NOTHING_HEARD)
        })
      } else if (event.type === 'result') {
        let events
        try { events = JSON.parse(event.json) } catch { return }
        const { text, ended } = run.transcript.apply(events)
        if (text && text !== run.text) {
          run.text = text
          onText(text)
          if (!run.stopping) wait(AFTER_SPEECH, stop)
        }
        if (ended && run.text && !run.stopping) stop()
      } else if (event.type === 'done') {
        end(run.live && !run.stopping && !run.text ? NOTHING_HEARD : '')
      } else if (event.type === 'error') {
        end(PROBLEMS[event.code] || FAILED)
      }
    },
  }
}
