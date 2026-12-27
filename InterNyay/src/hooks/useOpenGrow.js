import { useLayoutEffect, useRef } from 'react'

const DURATION = 420

// Makes a folder card grow open smoothly instead of jumping to its full height.
// Put the returned ref on the card; its first child must be the title bar that stays visible while closed.
// A card that is already open when the page is drawn does not move. Closing stays immediate.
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
    el.style.overflow = 'hidden'   // nothing may show below the growing edge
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
