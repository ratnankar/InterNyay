import { useEffect } from 'react'
import { NON_TEXT_INPUTS } from './text'

const KEEP = ['one-time-code']

const NEEDS_NO_MATCH = ['text', 'search', 'email', 'tel', 'url']
const NO_MATCH = 'nope'

function lockField(el) {
  if (!el || !el.tagName) return
  const tag = el.tagName.toUpperCase()

  if (tag === 'FORM') {
    if (el.getAttribute('autocomplete') !== 'off') el.setAttribute('autocomplete', 'off')
    return
  }

  if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return

  const type = (el.getAttribute('type') || 'text').toLowerCase()
  if (tag === 'INPUT' && NON_TEXT_INPUTS.includes(type)) return

  const current = el.getAttribute('autocomplete')
  if (KEEP.includes(current)) return

  const wanted = tag === 'INPUT' && type === 'password' ? 'new-password' : tag === 'INPUT' && NEEDS_NO_MATCH.includes(type) ? NO_MATCH : 'off'
  if (current !== wanted) el.setAttribute('autocomplete', wanted)

  if (el.getAttribute('data-lpignore') !== 'true') {
    el.setAttribute('data-lpignore', 'true')
    el.setAttribute('data-1p-ignore', 'true')
    el.setAttribute('data-bwignore', 'true')
    el.setAttribute('data-form-type', 'other')
  }
}

const FIELD_SELECTOR = 'input, textarea, select, form'

function lockTree(root) {
  if (!root || root.nodeType !== 1) return
  lockField(root)
  if (root.querySelectorAll) root.querySelectorAll(FIELD_SELECTOR).forEach(lockField)
}

export function useDisableAutofill(enabled) {
  useEffect(() => {
    if (!enabled) return undefined

    lockTree(document.body)

    const observer = new MutationObserver(mutations => {
      for (const m of mutations) m.addedNodes.forEach(lockTree)
    })
    observer.observe(document.body, { childList: true, subtree: true })

    const onFocus = e => lockField(e.target)
    document.addEventListener('focusin', onFocus, true)

    return () => {
      observer.disconnect()
      document.removeEventListener('focusin', onFocus, true)
    }
  }, [enabled])
}
