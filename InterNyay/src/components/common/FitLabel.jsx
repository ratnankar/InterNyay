import { useLayoutEffect, useRef, useState } from 'react'

export default function FitLabel({ full, short }) {
  const box = useRef(null)
  const ruler = useRef(null)
  const [useShort, setUseShort] = useState(false)

  useLayoutEffect(() => {
    const el = box.current
    if (!el || !short || short === full) return undefined
    const check = () => {
      if (!ruler.current) return
      setUseShort(ruler.current.offsetWidth > el.clientWidth)
    }
    check()
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null
    observer?.observe(el)
    document.fonts?.ready?.then(check)
    window.addEventListener('resize', check)
    return () => { observer?.disconnect(); window.removeEventListener('resize', check) }
  }, [full, short])

  return (
    <span ref={box} className="fit-label" title={useShort ? full : undefined}>
      {useShort ? short : full}
      <span ref={ruler} className="fit-label__ruler" aria-hidden="true">{full}</span>
    </span>
  )
}
