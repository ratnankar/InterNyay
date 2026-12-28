import { useLayoutEffect, useRef, useState } from 'react'

export default function useChipConnector(deps) {
  const chipsRef = useRef(null)
  const subChipsRef = useRef(null)
  const [elbowX, setElbowX] = useState(null)
  const [childX, setChildX] = useState(null)
  useLayoutEffect(() => {
    const row = chipsRef.current
    const measure = () => {
      const chip = row?.querySelector('[data-chip="disposed"]')
      if (!row || !chip) return
      const r = row.getBoundingClientRect()
      const c = chip.getBoundingClientRect()
      setElbowX(Math.round(c.left - r.left + c.width / 2))
      const first = subChipsRef.current?.querySelector('button')
      if (first) {
        const f = first.getBoundingClientRect()
        setChildX(Math.round(f.left - r.left + f.width / 2))
      }
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('orientationchange', measure)
    row?.addEventListener('scroll', measure)
    document.fonts?.ready?.then(measure)
    const observer = typeof ResizeObserver !== 'undefined' && row ? new ResizeObserver(measure) : null
    if (observer) observer.observe(row)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('orientationchange', measure)
      row?.removeEventListener('scroll', measure)
      observer?.disconnect()
    }
  }, deps)

  const connectorStyle = elbowX != null ? { '--elbow-x': `${elbowX}px`, '--child-x': `${childX ?? 0}px` } : undefined
  return { chipsRef, subChipsRef, connectorStyle }
}
