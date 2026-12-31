import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import useScrollUpHint from '../../hooks/useScrollUpHint'
import '../../styles/components/scroll-top.css'

const SHOW_AFTER = 300

export default function ModalScrollTopButton() {
  const [pos, setPos] = useState(null)
  const modalRef = useRef(null)
  const [shown, setShown] = useState(false)
  const track = useScrollUpHint(setShown)

  useEffect(() => {
    const place = modal => {
      if (!modal || !modal.isConnected || modal.scrollTop <= SHOW_AFTER) {
        modalRef.current = null
        setPos(null)
        return
      }
      modalRef.current = modal
      const r = modal.getBoundingClientRect()
      setPos({ left: r.right - 56, top: Math.min(r.bottom, window.innerHeight) - 118 })
    }

    const onScroll = e => {
      const t = e.target
      if (t && t.nodeType === 1 && t.classList.contains('modal')) { track(t.scrollTop, SHOW_AFTER); place(t) }
    }
    const refresh = () => { if (modalRef.current) place(modalRef.current) }

    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', refresh)
    const watcher = new MutationObserver(refresh)
    watcher.observe(document.body, { childList: true, subtree: true })
    return () => {
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', refresh)
      watcher.disconnect()
    }
  }, [track])

  if (!pos || !shown) return null
  return createPortal(
    <button
      type="button"
      className="scroll-top-btn scroll-top-btn--modal"
      style={{ left: pos.left, top: pos.top }}
      onClick={() => modalRef.current?.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
      aria-label="Go to top of this window"
      title="Go to top"
    >
      <svg className="scroll-top-btn__arrow" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
        <path d="M12 4l8 8-1.41 1.41L13 7.83V20h-2V7.83l-5.59 5.58L4 12z" />
      </svg>
    </button>,
    document.body,
  )
}
