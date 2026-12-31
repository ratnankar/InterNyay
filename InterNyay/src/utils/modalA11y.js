import { useEffect } from 'react'

const DIALOG_SELECTOR = '.modal, .drawer, .imp-notif__card'
const SELF_HANDLED = '.crop-frame, .imp-notif__card, .pdf-modal--fill, .image-viewer, .confirm-dialog'
let titleCounter = 0

function describe(box) {
  if (box.getAttribute('role')) return
  box.setAttribute('role', 'dialog')
  box.setAttribute('aria-modal', 'true')
  if (!box.hasAttribute('aria-labelledby') && !box.hasAttribute('aria-label')) {
    const title = box.querySelector('.modal__title, .drawer__title, h2, h3')
    if (title) {
      if (!title.id) title.id = `dialog-title-${++titleCounter}`
      box.setAttribute('aria-labelledby', title.id)
    }
  }
  setTimeout(() => {
    if (!box.isConnected || box.contains(document.activeElement)) return
    if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '-1')
    box.focus({ preventScroll: true })
  }, 0)
}

function scan(node) {
  if (node.nodeType !== 1) return
  if (node.matches(DIALOG_SELECTOR)) describe(node)
  node.querySelectorAll?.(DIALOG_SELECTOR).forEach(describe)
}

function topOverlay() {
  let top = null
  let topZ = -Infinity
  document.querySelectorAll('.overlay').forEach(el => {
    if (el.closest('.modal-portal--closing')) return
    const z = parseInt(getComputedStyle(el).zIndex, 10)
    const value = Number.isNaN(z) ? 0 : z
    if (value >= topZ) { top = el; topZ = value }
  })
  return top
}

export function useModalA11y() {
  useEffect(() => {
    scan(document.body)
    const observer = new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(scan)))
    observer.observe(document.body, { childList: true, subtree: true })

    function onKeyDown(e) {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
      if (e.target instanceof Element && e.target.closest('[aria-expanded="true"], [role="listbox"], .dropdown--open')) return
      const overlay = topOverlay()
      if (!overlay || overlay.querySelector(SELF_HANDLED)) return
      const close = overlay.querySelector('button[aria-label="Close"]')
      if (close && !close.disabled) {
        e.preventDefault()
        close.click()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { observer.disconnect(); document.removeEventListener('keydown', onKeyDown) }
  }, [])
}
