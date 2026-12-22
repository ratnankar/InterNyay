const CHECK_EVERY = 60000
const APPLY_EVERY = 2000
const FRESH_FOR = 5000
const APPLIED_KEY = 'app_build_applied'

export function watchForUpdates() {
  if (!('serviceWorker' in navigator)) return

  const openedAt = Date.now()
  let next = ''
  let edited = false
  let used = false
  let path = window.location.pathname

  function apply() {
    if (window.location.pathname !== path) {
      path = window.location.pathname
      edited = false
      used = false
    } else if (document.visibilityState !== 'hidden' && (used || Date.now() - openedAt > FRESH_FOR)) {
      return
    }
    if (edited || document.querySelector('.overlay, .drawer')) return
    try {
      sessionStorage.setItem(APPLIED_KEY, next)
    } catch {
      return
    }
    next = ''
    window.location.reload()
  }

  document.addEventListener('input', () => { edited = true }, true)
  document.addEventListener('pointerdown', () => { used = true }, true)
  document.addEventListener('keydown', () => { used = true }, true)

  async function latestBuild() {
    const response = await fetch('/version.json', { cache: 'no-store' })
    if (!response.ok) return ''
    return (await response.json()).build || ''
  }

  async function check(registration) {
    if (!navigator.onLine) return
    try {
      const build = await latestBuild()
      if (!build || build === __BUILD_ID__ || build === sessionStorage.getItem(APPLIED_KEY)) return
      await registration.update()
      const worker = registration.installing || registration.waiting
      if (worker) {
        worker.addEventListener('statechange', () => { if (worker.state === 'activated') check(registration) })
        return
      }
      next = build
      apply()
    } catch {
      next = ''
    }
  }

  setInterval(() => { if (next) apply() }, APPLY_EVERY)

  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    .then(registration => {
      check(registration)
      setInterval(() => check(registration), CHECK_EVERY)
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check(registration)
        else if (next) apply()
      })
    })
    .catch(() => {})
}
