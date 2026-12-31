import { animate } from 'motion'
import { FLICK, SMOOTH, reducedMotion, running, stopSpring } from './spring'
import { haptic } from './haptics'

const HEADER = '.modal__header, .drawer__header, .chat__header'
const CLOSE = '[aria-label="Close"], [aria-label="Cancel"], [aria-label="Minimize assistant"]'
const CONTROL = 'button, a, input, select, textarea, label, [role="button"]'
const SLOP = 10

const rubber = (over, size) => (over * size * 0.55) / (size + 0.55 * Math.abs(over))
const project = velocity => velocity * 0.99 / 0.01

export function swipeDismiss() {
  let drag = null

  const place = (el, axis, value) => {
    el.style.translate = axis === 'x' ? `${value}px 0` : `0 ${value}px`
  }

  const settle = (el, axis, from, to, velocity = 0, done) => {
    running.get(el)?.stop()
    if (reducedMotion()) {
      place(el, axis, to)
      done?.()
      return
    }
    running.set(el, animate(from, to, {
      ...(Math.abs(velocity) > 300 ? FLICK : SMOOTH),
      velocity,
      onUpdate: value => place(el, axis, value),
      onComplete: () => done?.(),
    }))
  }

  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return
    const header = event.target.closest?.(HEADER)
    if (!header || event.target.closest(CONTROL)) return
    const el = header.closest('.modal, .drawer, .chat__panel')
    const close = header.querySelector(CLOSE)
    if (!el || !close || close.disabled) return
    const axis = el.classList.contains('drawer') ? 'x' : 'y'
    const [x = 0, y = 0] = getComputedStyle(el).translate.split(' ').map(v => parseFloat(v) || 0)
    stopSpring(el)
    el.getAnimations().forEach(a => a.cancel())
    delete el.dataset.swiped
    el.style.animation = 'none'
    const base = axis === 'x' ? x : y
    place(el, axis, base)
    const start = axis === 'x' ? event.clientX : event.clientY
    drag = { el, header, close, axis, base, start, offset: base, active: false, id: event.pointerId, history: [[start, event.timeStamp]] }
    header.setPointerCapture(event.pointerId)
  })

  document.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return
    const point = drag.axis === 'x' ? event.clientX : event.clientY
    const delta = point - drag.start
    if (!drag.active && Math.abs(delta) < SLOP) return
    drag.active = true
    const raw = drag.base + delta
    const size = drag.axis === 'x' ? drag.el.offsetWidth : drag.el.offsetHeight
    drag.offset = raw >= 0 ? raw : rubber(raw, size)
    drag.history = [...drag.history.slice(-3), [point, event.timeStamp]]
    place(drag.el, drag.axis, drag.offset)
  })

  const release = event => {
    if (!drag || event.pointerId !== drag.id) return
    const { el, close, axis, offset, history, active } = drag
    drag = null
    const [first, firstTime] = history[0]
    const [last, lastTime] = history[history.length - 1]
    const idle = event.timeStamp - lastTime > 100
    const velocity = idle ? 0 : (last - first) / Math.max(lastTime - firstTime, 1)
    const size = axis === 'x' ? el.offsetWidth : el.offsetHeight
    const dismiss = active && event.type === 'pointerup' && offset + project(velocity) > size / 2
    const speed = velocity * 1000
    if (!dismiss) {
      if (active && offset > 24) haptic('snap')
      settle(el, axis, offset, 0, speed)
      return
    }
    const away = axis === 'x' ? window.innerWidth : window.innerHeight
    haptic('commit')
    settle(el, axis, offset, away, speed, () => {
      el.dataset.swiped = ''
      close.click()
      setTimeout(() => {
        if (!el.isConnected || !('swiped' in el.dataset)) return
        delete el.dataset.swiped
        settle(el, axis, away, 0)
      }, 100)
    })
  }

  document.addEventListener('pointerup', release)
  document.addEventListener('pointercancel', release)
}
