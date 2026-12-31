import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export default function ModalPortal({ children }) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const el = ref.current
    const openedAt = performance.now()
    return () => {
      if (!el || !el.isConnected || performance.now() - openedAt < 250) return
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
      const ghost = el.cloneNode(true)
      const from = el.querySelectorAll('canvas')
      ghost.querySelectorAll('canvas').forEach((c, i) => {
        try { c.getContext('2d')?.drawImage(from[i], 0, 0) } catch {}
      })
      ghost.classList.add('modal-portal--closing')
      ghost.setAttribute('aria-hidden', 'true')
      ghost.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'))
      ghost.querySelectorAll('input, textarea, select, button, a').forEach(n => { n.tabIndex = -1 })
      document.body.appendChild(ghost)
      setTimeout(() => ghost.remove(), 200)
    }
  }, [])

  return createPortal(<div ref={ref} className="modal-portal">{children}</div>, document.body)
}
