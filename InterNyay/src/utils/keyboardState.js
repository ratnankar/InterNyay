const TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file]):not([type=range]):not([type=color]):not([type=date]):not([type=time]):not([type=month]):not([type=datetime-local]):not([readonly]), textarea:not([readonly]), [contenteditable=""], [contenteditable="true"]'
const KEYBOARD_MIN = 150

export function trackKeyboard() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const view = window.visualViewport
  const isTyping = el => !!el && el.matches?.(TYPING)
  let timer = 0
  let full = 0
  let width = 0
  let wasUp = false

  const update = () => {
    const typing = isTyping(document.activeElement)
    const height = view ? view.height * view.scale : window.innerHeight
    if (window.innerWidth !== width) { width = window.innerWidth; full = 0 }
    full = Math.max(full, height, window.innerHeight)
    const up = full - height > KEYBOARD_MIN
    wasUp = typing && (wasUp || up)
    root.classList.toggle('kb-open', typing && (up || !wasUp))
  }
  const sync = () => {
    clearTimeout(timer)
    timer = setTimeout(update, 60)
  }
  document.addEventListener('focusin', sync)
  document.addEventListener('focusout', sync)
  document.addEventListener('pointerup', sync)
  view?.addEventListener('resize', sync)
}
