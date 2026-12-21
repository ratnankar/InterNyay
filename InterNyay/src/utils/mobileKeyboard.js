// Phones and tablets: the keyboard opens only when the user taps a field, and the focused field stays above it
const NOT_TEXT = ['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'image', 'hidden']

const isTextField = el =>
  !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !NOT_TEXT.includes(el.type)))

export function mobileKeyboard() {
  if (!window.matchMedia('(pointer: coarse)').matches) return

  // Code (including autoFocus) may move between fields while typing, but may not open the keyboard by itself
  for (const Field of [window.HTMLInputElement, window.HTMLTextAreaElement]) {
    const nativeFocus = window.HTMLElement.prototype.focus
    Field.prototype.focus = function focus(options) {
      if (isTextField(this) && !isTextField(document.activeElement)) return
      nativeFocus.call(this, options)
    }
  }

  // Scroll the focused field into the space left above the keyboard
  let timer
  const reveal = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      const el = document.activeElement
      const view = window.visualViewport
      if (!isTextField(el)) return
      const box = el.getBoundingClientRect()
      const top = view?.offsetTop ?? 0
      const bottom = top + (view?.height ?? window.innerHeight)
      if (box.top < top + 64 || box.bottom > bottom - 16) {
        // A tall text area is aligned by its top, so the first lines are not pushed off screen
        el.scrollIntoView({ block: box.height > (bottom - top) / 2 ? 'start' : 'center', behavior: 'smooth' })
      }
    }, 300) // wait for the keyboard to finish opening
  }
  document.addEventListener('focusin', reveal)
  window.visualViewport?.addEventListener('resize', reveal)
}
