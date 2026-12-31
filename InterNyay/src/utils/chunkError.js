const CHUNK_ERROR = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|ChunkLoadError|Loading chunk .* failed|Loading CSS chunk .* failed/i

export function isChunkError(error) {
  const text = typeof error === 'string' ? error : `${error?.name || ''} ${error?.message || ''}`
  return CHUNK_ERROR.test(text)
}

const KEY = 'internyay_chunk_reload'
const WINDOW_MS = 15000

export function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0)
    if (Date.now() - last < WINDOW_MS) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {}
  window.location.reload()
  return true
}
