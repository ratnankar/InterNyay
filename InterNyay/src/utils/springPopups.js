import { reducedMotion, running } from './spring'

const MODAL = '.modal, .pdf-modal, .imp-notif__card, .crop-modal'
const DRAWER = '.drawer'
const MENU = '.dropdown__list, .case-filter-menu__panel, .upload-menu__list'
const ALL = `${MODAL}, ${DRAWER}, ${MENU}`
const TRIGGER = 'button, [role="button"], a, summary, input, [tabindex]'

const EASE_IN = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EASE_OUT = 'cubic-bezier(0.4, 0, 1, 1)'

let trigger = null
let triggerAt = 0

const remember = event => {
  const hit = event.target?.closest?.(TRIGGER)
  if (!hit) return
  trigger = hit
  triggerAt = performance.now()
}

const originFor = el => {
  if (!trigger || !trigger.isConnected || performance.now() - triggerAt > 1500 || el.contains(trigger)) return null
  const from = trigger.getBoundingClientRect()
  const to = el.getBoundingClientRect()
  if (!to.width || !to.height || !from.width) return null
  const x = Math.min(Math.max(from.left + from.width / 2 - to.left, 0), to.width)
  const y = Math.min(Math.max(from.top + from.height / 2 - to.top, 0), to.height)
  return `${Math.round(x)}px ${Math.round(y)}px`
}

const play = (el, frames, duration, easing, fill, done) => {
  running.get(el)?.stop()
  if (typeof el.animate !== 'function') {
    done?.()
    return
  }
  const animation = el.animate(frames, { duration, easing, fill })
  running.set(el, { stop: () => animation.cancel() })
  animation.onfinish = () => {
    if (fill === 'none') running.delete(el)
    done?.()
  }
}

function enter(el) {
  if (el.dataset.springed !== undefined || reducedMotion()) return
  el.dataset.springed = ''
  const drawer = el.matches(DRAWER)
  const menu = el.matches(MENU)
  if (!drawer) {
    const origin = originFor(el)
    if (origin) el.style.transformOrigin = origin
  }
  if (drawer) {
    play(el, [{ translate: '100% 0' }, { translate: '0 0' }], 260, EASE_IN, 'none')
    return
  }
  const from = { opacity: 0, scale: menu ? 0.96 : 0.97, translate: menu ? '0 0' : '0 8px' }
  play(el, [from, { opacity: 1, scale: 1, translate: '0 0' }], menu ? 140 : 200, EASE_IN, 'none')
}

function leave(el) {
  if (el.dataset.springed === 'out' || reducedMotion() || el.hasAttribute('data-swiped')) return
  el.dataset.springed = 'out'
  if (el.matches(DRAWER)) {
    play(el, [{ translate: '0 0' }, { translate: '100% 0' }], 180, EASE_OUT, 'forwards')
    return
  }
  play(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.97 }], 140, EASE_OUT, 'forwards')
}

function visit(node) {
  if (node.nodeType !== 1) return
  const els = node.matches?.(ALL) ? [node] : []
  node.querySelectorAll?.(ALL).forEach(n => els.push(n))
  els.forEach(el => (el.closest('.modal-portal--closing') ? leave(el) : enter(el)))
}

function exitMenu(node, parent, next) {
  if (!node.matches?.(MENU) || reducedMotion() || node.dataset.springed === 'out') return
  if (!parent?.isConnected || node.closest('.modal-portal--closing')) return
  if (node.style.visibility === 'hidden') return
  node.dataset.springed = 'out'
  node.style.pointerEvents = 'none'
  node.setAttribute('aria-hidden', 'true')
  parent.insertBefore(node, next && next.parentNode === parent ? next : null)
  play(node, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.97 }], 120, EASE_OUT, 'forwards', () => node.remove())
  setTimeout(() => node.remove(), 400)
}

export function springPopups() {
  if (!window.matchMedia) return
  const root = document.documentElement
  const sync = () => root.toggleAttribute('data-spring', !reducedMotion())
  sync()
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', sync)
  document.addEventListener('pointerdown', remember, true)
  document.addEventListener('keydown', remember, true)
  new MutationObserver(records => records.forEach(r => {
    r.addedNodes.forEach(visit)
    r.removedNodes.forEach(n => { if (n.nodeType === 1 && n.dataset?.springed !== 'out') exitMenu(n, r.target, r.nextSibling) })
  }))
    .observe(document.body, { childList: true, subtree: true })
}
