import { useLayoutEffect, useRef } from 'react'

const DURATION = 420

export default function useOpenGrow(isOpen) {
  const ref = useRef(null)
  const wasOpen = useRef(isOpen)

  useLayoutEffect(() => {
    const opened = isOpen && !wasOpen.current
    wasOpen.current = isOpen
    const el = ref.current
    if (!opened || !el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined

    const full = el.offsetHeight
    const closed = el.firstElementChild?.offsetHeight ?? 0
    el.style.overflow = 'hidden'
    const motion = el.animate(
      [{ height: `${closed}px` }, { height: `${full}px` }],
      { duration: DURATION, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
    )
    const done = () => { el.style.overflow = '' }
    motion.onfinish = done
    motion.oncancel = done
    return () => motion.cancel()
  }, [isOpen])

  return ref
}
