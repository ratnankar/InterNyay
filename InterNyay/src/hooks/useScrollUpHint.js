import { useCallback, useEffect, useRef } from 'react'

const STEP = 4
const IDLE_MS = 2500

export default function useScrollUpHint(setShown) {
  const last = useRef(0)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  return useCallback((y, threshold) => {
    const moved = y - last.current
    if (Math.abs(moved) < STEP && y > threshold) return
    last.current = y
    clearTimeout(timer.current)
    const up = moved < 0 && y > threshold
    setShown(up)
    if (up) timer.current = setTimeout(() => setShown(false), IDLE_MS)
  }, [setShown])
}
