const listeners = new Set()
const EVERY_MS = 120_000
const MIN_GAP_MS = 30_000
let started = false
let last = 0

function fire() {
  if (typeof document === 'undefined' || document.visibilityState !== 'visible') return
  const now = Date.now()
  if (now - last < MIN_GAP_MS) return
  last = now
  listeners.forEach(fn => { try { fn() } catch {} })
}

function start() {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('focus', fire)
  document.addEventListener('visibilitychange', fire)
  setInterval(fire, EVERY_MS)
}

export function onLiveRefresh(fn) {
  start()
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
