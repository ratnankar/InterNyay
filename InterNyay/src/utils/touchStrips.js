const EXTRA = '.court-pref__chips, .corp-tabs, .options-admin__lists, .case-filter-menu__presets, .sched-days, .change-judge__tabs, .qa-chips, .picker__chips, .spec-chips, .no-hearing-reason__chips, .misc-view-tabs'
const STRIPS = '.case-filters, .status-tiles, .todo-sidebar__nav, .admin__tabs, .admin__subtabs, [data-hscroll], .qa-filter-row, .contact-filters, .ecs-modes, .import-chips, .import-filters, .txn-period__chips, .misc-subfilters, ' + EXTRA
const SLOP = 6

function fadeEdges() {
  const watched = new WeakSet()
  const mark = el => {
    const start = el.scrollLeft > 2
    const end = el.scrollWidth - el.clientWidth - el.scrollLeft > 2
    const found = start && end ? 'both' : start ? 'start' : end ? 'end' : ''
    const edge = found && getComputedStyle(el).flexDirection !== 'column' ? found : ''
    if (!edge) delete el.dataset.edge
    else if (el.dataset.edge !== edge) el.dataset.edge = edge
  }
  const resize = new ResizeObserver(entries => entries.forEach(entry => mark(entry.target)))
  let frame = 0
  const scan = () => {
    frame = 0
    document.querySelectorAll(STRIPS).forEach(el => {
      if (!watched.has(el)) { watched.add(el); resize.observe(el) }
      mark(el)
    })
  }
  const queue = () => { frame ||= requestAnimationFrame(scan) }
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true, characterData: true })
  document.addEventListener('scroll', e => { if (e.target instanceof Element && e.target.matches(STRIPS)) mark(e.target) }, { capture: true, passive: true })
  document.fonts?.ready.then(queue)
  queue()
}

export function touchStrips() {
  if (typeof window === 'undefined') return
  const root = document.documentElement
  fadeEdges()

  let s = null
  let raf = 0

  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0 }

  document.addEventListener('touchstart', e => {
    root.classList.add('js-touch-strips')
    stop()
    s = null
    if (e.touches.length !== 1) return
    const el = e.target instanceof Element ? e.target.closest(STRIPS) : null
    if (!el || el.scrollWidth <= el.clientWidth + 1) return
    const t = e.touches[0]
    s = { el, x: t.clientX, y: t.clientY, left: el.scrollLeft, mode: null, lastX: t.clientX, lastT: e.timeStamp, v: 0 }
  }, { passive: true })

  document.addEventListener('touchmove', e => {
    if (!s || e.touches.length !== 1) return
    const t = e.touches[0]
    const dx = t.clientX - s.x
    const dy = t.clientY - s.y
    if (!s.mode) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return
      s.mode = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    }
    if (s.mode !== 'x') return
    if (e.cancelable) e.preventDefault()
    s.el.scrollLeft = s.left - dx
    const dt = e.timeStamp - s.lastT
    if (dt > 0) s.v = (s.lastX - t.clientX) / dt
    s.lastX = t.clientX
    s.lastT = e.timeStamp
  }, { passive: false })

  const end = e => {
    if (!s) return
    const { el, mode } = s
    let v = s.v * 16
    const idle = e.timeStamp - s.lastT > 80
    s = null
    if (mode !== 'x' || idle || Math.abs(v) < 0.5) return
    const glide = () => {
      el.scrollLeft += v
      v *= 0.95
      raf = Math.abs(v) > 0.4 ? requestAnimationFrame(glide) : 0
    }
    raf = requestAnimationFrame(glide)
  }
  document.addEventListener('touchend', end, { passive: true })
  document.addEventListener('touchcancel', end, { passive: true })

  const MOUSE_STRIPS = '.case-filters, .status-tiles, .todo-sidebar__nav, [data-hscroll], .qa-filter-row, .contact-filters, .ecs-modes, .import-chips, .import-filters, .txn-period__chips, .misc-subfilters, ' + EXTRA
  let m = null
  let suppressClick = false
  document.addEventListener('mousedown', e => {
    m = null
    if (e.button !== 0) return
    const el = e.target instanceof Element ? e.target.closest(MOUSE_STRIPS) : null
    if (!el || el.scrollWidth <= el.clientWidth + 1) return
    m = { el, x: e.clientX, left: el.scrollLeft, moved: false }
  })
  document.addEventListener('mousemove', e => {
    if (!m) return
    if (e.buttons !== 1) { m = null; return }
    const dx = e.clientX - m.x
    if (!m.moved && Math.abs(dx) < SLOP) return
    m.moved = true
    e.preventDefault()
    m.el.scrollLeft = m.left - dx
  })
  document.addEventListener('mouseup', () => {
    if (m?.moved) { suppressClick = true; setTimeout(() => { suppressClick = false }, 0) }
    m = null
  })
  document.addEventListener('click', e => {
    if (suppressClick) { e.stopPropagation(); e.preventDefault(); suppressClick = false }
  }, true)
}
