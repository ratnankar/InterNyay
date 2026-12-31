import { useCallback, useLayoutEffect, useState } from 'react'

export default function useGridColumns() {
  const [el, setEl] = useState(null)
  const [columns, setColumns] = useState(1)
  const gridRef = useCallback(node => setEl(node), [])

  useLayoutEffect(() => {
    if (!el) return undefined
    const count = () => {
      const tracks = getComputedStyle(el).gridTemplateColumns
      const n = tracks && tracks !== 'none' ? tracks.trim().split(/\s+/).length : 1
      setColumns(prev => (prev === n ? prev : Math.max(n, 1)))
    }
    count()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', count)
      return () => window.removeEventListener('resize', count)
    }
    const ro = new ResizeObserver(count)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])

  return [columns, gridRef]
}
