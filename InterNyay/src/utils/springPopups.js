import { animate } from 'motion'
import { ENTER, EXIT, SHEET, reducedMotion, running } from './spring'

const MODAL = '.modal, .pdf-modal, .imp-notif__card, .crop-modal'
const DRAWER = '.drawer'
const MENU = '.dropdown__list, .case-filter-menu__panel, .upload-menu'
const ALL = `${MODAL}, ${DRAWER}, ${MENU}`
const TRIGGER = 'button, [role="button"], a, summary, input, [tabindex]'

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

const tween = (el, from, to, config, write, done) => {
  running.get(el)?.stop()
  running.set(el, animate(0, 1, {
    ...config,
    onUpdate: p => write(from + (to - from) * p, p),
    onComplete: () => { running.delete(el); done?.() },
  }))
}

const clear = el => {
  el.style.filter = ''
  el.style.translate = ''
  el.style.scale = ''
  el.style.opacity = ''
}

function enter(el) {
  if (el.dataset.springed !== undefined || reducedMotion()) return
  el.dataset.springed = ''
  const drawer = el.matches(DRAWER)
  const menu = el.matches(MENU)
  el.style.opacity = '0'
  requestAnimationFrame(() => {
    if (!el.isConnected) return
    const origin = drawer ? null : originFor(el)
    if (origin) el.style.transformOrigin = origin
    if (drawer) {
      const width = el.offsetWidth
      el.style.translate = `${width}px 0`
      el.style.opacity = ''
      tween(el, width, 0, SHEET, v => { el.style.translate = `${v}px 0` }, () => clear(el))
      return
    }
    const rise = menu ? 0 : 12
    const from = menu ? 0.94 : 0.95
    tween(el, 0, 1, menu ? ENTER : SHEET, (_, p) => {
      if (menu) el.style.filter = `blur(${(1 - p) * 4}px)`
      el.style.opacity = String(Math.min(Math.max(p * 1.6, 0), 1))
      el.style.scale = String(from + (1 - from) * p)
      el.style.translate = `0 ${rise * (1 - p)}px`
    }, () => clear(el))
  })
}

function leave(el) {
  if (el.dataset.springed === 'out' || reducedMotion() || el.hasAttribute('data-swiped')) return
  el.dataset.springed = 'out'
  const drawer = el.matches(DRAWER)
  if (drawer) {
    const width = el.offsetWidth
    tween(el, 0, width, EXIT, v => { el.style.translate = `${v}px 0` })
    return
  }
  tween(el, 0, 1, EXIT, (_, p) => {
    el.style.opacity = String(1 - p)
    el.style.scale = String(1 - 0.05 * p)
    el.style.translate = `0 ${12 * p}px`
  })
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
  tween(node, 0, 1, EXIT, (_, p) => {
    node.style.opacity = String(1 - p)
    node.style.scale = String(1 - 0.04 * p)
    node.style.filter = `blur(${p * 3}px)`
  }, () => node.remove())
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
