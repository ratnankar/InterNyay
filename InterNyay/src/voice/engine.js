import EngineWorker from './engine.worker.js?worker'

const BLOCKED = 'Microphone access is blocked. Allow the microphone for this site in the browser settings.'
const NO_MICROPHONE = 'No microphone was found.'
const BUSY = 'The microphone is not available. Close other apps using it and try again.'
const AUDIO = { channelCount: 1, echoCancellation: false, noiseSuppression: false }

export const available = () => typeof window !== 'undefined'
  && window.isSecureContext !== false
  && !!navigator.mediaDevices?.getUserMedia
  && typeof WebAssembly === 'object'
  && typeof Worker === 'function'
  && typeof AudioWorkletNode === 'function'
  && typeof DecompressionStream === 'function'

const friendly = error => Object.assign(new Error('microphone'), {
  friendly: error.name === 'NotAllowedError' || error.name === 'SecurityError' ? BLOCKED : error.name === 'NotFoundError' ? NO_MICROPHONE : BUSY,
})

export function createEngine() {
  let worker = null
  let emit = () => {}
  let context = null
  let stream = null
  let node = null
  let wanted = 0
  let known = 0
  let waiting = []

  const closeMicrophone = () => {
    stream?.getTracks().forEach(track => track.stop())
    stream = null
    if (node) node.port.onmessage = null
    node?.disconnect()
    node = null
    context?.close().catch(() => {})
    context = null
  }

  const dispose = () => {
    worker?.terminate()
    worker = null
  }

  const answer = (value, code) => {
    waiting.forEach(([resolve, reject]) => (value ? resolve(value) : reject(new Error(code || 'model'))))
    waiting = []
  }

  async function connect(id) {
    if (wanted !== id || !stream || !context) return
    try {
      await context.audioWorklet.addModule('/tinyasr/mic-worklet.js')
      if (wanted !== id) return
      node = new AudioWorkletNode(context, 'internyay-mic')
      node.port.onmessage = ({ data }) => { if (wanted === id) worker?.postMessage({ type: 'audio', id, samples: data }, [data.buffer]) }
      context.createMediaStreamSource(stream).connect(node)
      await context.resume()
      if (wanted === id) emit({ id, type: 'listening' })
    } catch {
      if (wanted !== id) return
      closeMicrophone()
      emit({ id, type: 'error', code: 'audio-capture' })
    }
  }

  function spawn() {
    if (worker) return worker
    worker = new EngineWorker()
    worker.onmessage = ({ data }) => {
      if (data.type === 'version') {
        known = data.value
        answer(data.value, data.code)
      } else if (data.type === 'ready') {
        connect(data.id)
      } else {
        if ((data.type === 'done' || data.type === 'error') && data.id === wanted) closeMicrophone()
        emit(data)
      }
    }
    worker.onerror = () => {
      dispose()
      closeMicrophone()
      answer(0, 'model')
      emit({ id: wanted, type: 'error', code: 'model' })
    }
    return worker
  }

  return {
    subscribe(handler) {
      emit = handler
      return {
        remove() {
          emit = () => {}
          closeMicrophone()
          dispose()
        },
      }
    },
    prepare() {
      const Context = window.AudioContext || window.webkitAudioContext
      context = new Context()
      context.resume().catch(() => {})
    },
    version() {
      if (known) return known
      return new Promise((resolve, reject) => {
        waiting.push([resolve, reject])
        spawn().postMessage({ type: 'version' })
      })
    },
    async start(id, language, asr, vad) {
      wanted = id
      const opened = await navigator.mediaDevices.getUserMedia({ audio: AUDIO }).catch(error => { throw friendly(error) })
      if (wanted !== id) {
        opened.getTracks().forEach(track => track.stop())
        return
      }
      stream = opened
      spawn().postMessage({ type: 'load', id, language, asr, vad })
    },
    stop() {
      closeMicrophone()
      worker?.postMessage({ type: 'stop', id: wanted })
    },
    cancel() {
      wanted = 0
      closeMicrophone()
      worker?.postMessage({ type: 'cancel' })
    },
  }
}
