const CACHE = 'internyay-voice'

let runtime = null
let models = 0
let loaded = ''
let session = 0
let current = 0
let download = null

const send = (id, type, extra) => self.postMessage({ id, type, ...extra })

async function instantiate() {
  for (const file of ['tinyasr-relaxed.wasm', 'tinyasr.wasm']) {
    const response = await fetch(`/tinyasr/${file}`)
    if (!response.ok) throw new Error('network')
    const bytes = await response.arrayBuffer()
    if (!WebAssembly.validate(bytes)) continue
    const { instance } = await WebAssembly.instantiate(bytes, { env: { now: () => performance.now() / 1000 } })
    return instance.exports
  }
  throw new Error('model')
}

function wasm() {
  runtime ||= instantiate().catch(error => {
    runtime = null
    throw error
  })
  return runtime
}

function put(x, bytes) {
  const pointer = x.tinyasr_alloc(bytes.length)
  new Uint8Array(x.memory.buffer).set(bytes, pointer)
  return [pointer, bytes.length]
}

function read(x, pointer) {
  if (!pointer) return ''
  const memory = new Uint8Array(x.memory.buffer)
  let end = pointer
  while (memory[end]) end++
  return new TextDecoder().decode(memory.slice(pointer, end))
}

function withError(x, call) {
  const buffer = x.tinyasr_alloc(256)
  new Uint8Array(x.memory.buffer)[buffer] = 0
  try {
    const result = call(buffer, 256)
    if (!result) throw new Error(read(x, buffer) || 'model')
    return result
  } finally {
    x.tinyasr_dealloc(buffer, 256)
  }
}

const openCache = async () => {
  try { return await self.caches.open(CACHE) } catch { return null }
}

const fileName = url => url.slice(url.lastIndexOf('/') + 1)

async function fetchFile(url, signal, progress) {
  const cache = await openCache()
  const saved = await cache?.match(url)
  if (saved) return new Uint8Array(await saved.arrayBuffer())
  const response = await fetch(url, { signal }).catch(error => {
    throw error.name === 'AbortError' ? error : new Error('network')
  })
  if (!response.ok) throw new Error('network')
  const total = Number(response.headers.get('content-length')) || 0
  const reader = response.body.getReader()
  const chunks = []
  let received = 0
  let percent = -1
  for (;;) {
    const { done, value } = await reader.read().catch(error => {
      throw error.name === 'AbortError' ? error : new Error('network')
    })
    if (done) break
    chunks.push(value)
    received += value.length
    const next = total ? Math.min(100, Math.floor(received * 100 / total)) : -1
    if (next !== percent) progress?.(next / 100)
    percent = next
  }
  const blob = new Blob(chunks)
  try {
    await cache?.put(url, new Response(blob))
    for (const request of await cache?.keys() || []) {
      if (request.url !== url && fileName(request.url) === fileName(url)) await cache.delete(request)
    }
  } catch {}
  return new Uint8Array(await blob.arrayBuffer())
}

async function unpack(bytes) {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function forget(urls) {
  const cache = await openCache()
  await Promise.all(urls.map(url => cache?.delete(url)))
}

function closeSession(x) {
  if (session) x.tinyasr_session_free(session)
  session = 0
}

function unload(x) {
  closeSession(x)
  if (models) x.tinyasr_free(models)
  models = 0
  loaded = ''
}

async function load({ id, language, asr, vad }) {
  current = id
  download?.abort()
  download = new AbortController()
  const { signal } = download
  const x = await wasm()
  closeSession(x)
  if (asr !== loaded) {
    unload(x)
    try {
      const vadBytes = await unpack(await fetchFile(vad, signal))
      const asrBytes = await unpack(await fetchFile(asr, signal, fraction => send(id, 'progress', { fraction })))
      if (current !== id) return
      const model = put(x, asrBytes)
      const speech = put(x, vadBytes)
      try {
        models = withError(x, (error, size) => x.tinyasr_load(...model, ...speech, error, size))
        loaded = asr
      } finally {
        x.tinyasr_dealloc(...model)
        x.tinyasr_dealloc(...speech)
      }
    } catch (error) {
      if (error.name !== 'AbortError' && error.message !== 'network') await forget([asr, vad])
      throw error
    }
  }
  if (current !== id) return
  const code = put(x, new TextEncoder().encode(`${language}\0`))
  try {
    session = withError(x, (error, size) => x.tinyasr_session_new(models, code[0], x.tinyasr_clock(), 1, 0, error, size))
  } finally {
    x.tinyasr_dealloc(...code)
  }
  send(id, 'ready')
}

function result(x, id, pointer) {
  const json = read(x, pointer)
  if (json.length > 2) send(id, 'result', { json })
}

async function push({ id, samples }) {
  if (id !== current || !session) return
  const x = await wasm()
  const size = samples.length * 4
  const pointer = x.tinyasr_alloc(size)
  try {
    new Float32Array(x.memory.buffer, pointer, samples.length).set(samples)
    result(x, id, x.tinyasr_session_push(session, pointer, samples.length))
  } finally {
    x.tinyasr_dealloc(pointer, size)
  }
}

async function finish({ id }) {
  if (id !== current) return
  if (session) {
    const x = await wasm()
    result(x, id, x.tinyasr_session_finish(session))
    closeSession(x)
  } else {
    download?.abort()
  }
  current = 0
  send(id, 'done')
}

async function cancel() {
  current = 0
  download?.abort()
  if (session) closeSession(await wasm())
}

async function version() {
  try {
    const x = await wasm()
    self.postMessage({ type: 'version', value: x.tinyasr_version() })
  } catch (error) {
    self.postMessage({ type: 'version', value: 0, code: error.message === 'model' ? 'model' : 'network' })
  }
}

const HANDLERS = { version, load, audio: push, stop: finish, cancel }

self.onmessage = async ({ data }) => {
  try {
    await HANDLERS[data.type](data)
  } catch (error) {
    if (error.name === 'AbortError' || data.id !== current) return
    if (error instanceof WebAssembly.RuntimeError) {
      runtime = null
      models = 0
      session = 0
      loaded = ''
    }
    send(data.id, 'error', { code: error.message === 'network' ? 'network' : 'model' })
  }
}
