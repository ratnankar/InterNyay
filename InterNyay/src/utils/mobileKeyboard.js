import { NON_TEXT_INPUTS } from './text'

const isTextField = el =>
  !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable || (el.tagName === 'INPUT' && !NON_TEXT_INPUTS.includes(el.type)))

export function mobileKeyboard() {
  if (!window.matchMedia('(pointer: coarse)').matches) return

  for (const Field of [window.HTMLInputElement, window.HTMLTextAreaElement]) {
    const nativeFocus = window.HTMLElement.prototype.focus
    Field.prototype.focus = function focus(options) {
      if (isTextField(this) && !isTextField(document.activeElement)) return
      nativeFocus.call(this, options)
    }
  }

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
        el.scrollIntoView({ block: box.height > (bottom - top) / 2 ? 'start' : 'center', behavior: 'smooth' })
      }
    }, 300)
  }
  document.addEventListener('focusin', reveal)
  window.visualViewport?.addEventListener('resize', reveal)
}
