// Phones: while the on-screen keyboard is up <html> gets the class "kb-open".
// The CSS uses it to hide the floating buttons, which otherwise ride up above the keyboard and cover the page.
// Date and time fields open a picker, not a keyboard, so they are left out.
const TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=file]):not([type=range]):not([type=color]):not([type=date]):not([type=time]):not([type=month]):not([type=datetime-local]):not([readonly]), textarea:not([readonly]), [contenteditable=""], [contenteditable="true"]'
// The visible area has to shrink by at least this much (px) to count as a keyboard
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
    // Pinch zoom does not count, and turning the phone starts the measurement again
    const height = view ? view.height * view.scale : window.innerHeight
    if (window.innerWidth !== width) { width = window.innerWidth; full = 0 }
    full = Math.max(full, height, window.innerHeight)
    const up = full - height > KEYBOARD_MIN
    wasUp = typing && (wasUp || up)
    // Closing the keyboard with the phone's back button leaves the field focused: the buttons come back then too
    root.classList.toggle('kb-open', typing && (up || !wasUp))
  }
  const sync = () => {
    clearTimeout(timer)
    timer = setTimeout(update, 60)
  }
  document.addEventListener('focusin', sync)
  document.addEventListener('focusout', sync)
  // A field removed with its pop-up may not report losing focus, so the next tap checks again
  document.addEventListener('pointerup', sync)
  view?.addEventListener('resize', sync)
}
