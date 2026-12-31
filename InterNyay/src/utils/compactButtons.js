const BUTTONS = '.btn-gold, .btn-outline, .btn-danger, .btn-gold-secondary'

function words(el) {
  return [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim()
}

function isIconButton(el) {
  return words(el) !== '' && (!!el.querySelector(':scope > svg.icon') || el.hasAttribute('data-short'))
}

function wrapped(box) {
  if (!box) return false
  const cs = getComputedStyle(box)
  if (!cs.display.includes('flex') || cs.flexDirection.startsWith('column')) return false
  const kids = [...box.children].filter(c => c.offsetWidth > 0 && c.offsetHeight > 0)
  if (kids.length < 2) return false
  const firstRowBottom = Math.min(...kids.map(c => c.offsetTop + c.offsetHeight))
  return kids.some(c => c.offsetTop >= firstRowBottom - 1)
}

function overflows(box) {
  const kids = [...box.children].filter(c => c.matches(BUTTONS) && isIconButton(c))
  if (box.scrollWidth > box.clientWidth + 1 || wrapped(box)) return true
  if (kids.some(k => k.scrollWidth > k.clientWidth + 1)) return true
  return kids.length > 1 && wrapped(box.parentElement)
}

function evaluate() {
  const groups = new Set()
  document.querySelectorAll(BUTTONS).forEach(b => {
    if (!isIconButton(b) || b.parentElement?.hasAttribute('data-no-compact')) return
    if (!b.hasAttribute('aria-label') || b.dataset.autoLabel) { b.setAttribute('aria-label', words(b)); b.dataset.autoLabel = '1' }
    if (b.parentElement) groups.add(b.parentElement)
  })
  groups.forEach(g => {
    g.removeAttribute('data-compact')
    if (overflows(g)) {
      const hasShort = !!g.querySelector(':scope > [data-short]')
      g.setAttribute('data-compact', hasShort ? 'short' : 'icon')
      if (hasShort && overflows(g)) g.setAttribute('data-compact', 'icon')
    }
    g.querySelectorAll(':scope > [data-auto-label]').forEach(b => {
      if (g.hasAttribute('data-compact')) { if (!b.title) { b.title = b.getAttribute('aria-label'); b.dataset.autoTitle = '1' } }
      else if (b.dataset.autoTitle) { b.removeAttribute('title'); delete b.dataset.autoTitle }
    })
  })
}

function touchesButtons(mutations) {
  for (const m of mutations) {
    if (m.type === 'characterData') {
      if (m.target.parentElement?.closest(BUTTONS)) return true
      continue
    }
    if (m.target.closest?.(BUTTONS)) return true
    for (const n of [...m.addedNodes, ...m.removedNodes]) {
      if (n.nodeType === 1 && (n.matches(BUTTONS) || n.querySelector(BUTTONS))) return true
    }
  }
  return false
}

export function compactButtons() {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return
  let queued = false
  let last = 0
  const schedule = () => {
    if (queued) return
    queued = true
    const wait = Math.max(0, 120 - (performance.now() - last))
    setTimeout(() => requestAnimationFrame(() => {
      queued = false
      last = performance.now()
      if (!document.hidden) evaluate()
    }), wait)
  }
  new MutationObserver(mutations => { if (touchesButtons(mutations)) schedule() })
    .observe(document.body, { childList: true, subtree: true, characterData: true })
  window.addEventListener('resize', schedule)
  window.addEventListener('orientationchange', schedule)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule() })
  document.fonts?.ready?.then(schedule)
  schedule()
}
