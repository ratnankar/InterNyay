import { useEffect } from 'react'

const SKIP_TYPES = ['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'image']

export function enterKey(fn) {
  return e => {
    if (e.key !== 'Enter' || e.nativeEvent?.isComposing) return
    e.preventDefault()
    fn(e)
  }
}

function usable(btn) {
  return !btn.disabled && btn.getAttribute('aria-disabled') !== 'true' && btn.offsetParent !== null
}

function primaryButtonFor(input) {
  const modal = input.closest('.modal')
  let scope = input.closest('form, .modal, .card, .txn-gate__card, .account-modal')

  while (scope) {
    const rows = [...scope.querySelectorAll('.form-actions')]
    const row = rows.find(r => input.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING) || rows[rows.length - 1]

    if (row) {
      const buttons = [...row.querySelectorAll('.btn-gold, .btn-danger')].filter(usable)
      return buttons[buttons.length - 1] || null
    }

    if (!modal || scope === modal) return null
    scope = scope.parentElement?.closest('form, .modal, .card')
  }

  return null
}

export function useEnterToContinue() {
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key !== 'Enter' || e.defaultPrevented || e.isComposing) return
      if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return

      const el = e.target
      if (!(el instanceof HTMLInputElement) || SKIP_TYPES.includes(el.type)) return
      if (el.readOnly || el.disabled) return

      if (el.getAttribute('role') === 'combobox' || el.getAttribute('aria-expanded') === 'true') return
      if (el.closest('.dropdown, .picker__field, [data-enter="off"]')) return

      const btn = primaryButtonFor(el)
      if (!btn) return

      e.preventDefault()
      btn.click()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])
}
