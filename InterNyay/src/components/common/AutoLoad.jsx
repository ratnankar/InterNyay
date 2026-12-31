import { useEffect, useRef, useState } from 'react'

export default function AutoLoad({ onLoad, active = true, depKey = '' }) {
  const ref = useRef(null)
  const callback = useRef(onLoad)
  callback.current = onLoad
  const [supported] = useState(() => typeof IntersectionObserver !== 'undefined')

  useEffect(() => {
    const el = ref.current
    if (!active || !supported || !el) return undefined
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        observer.disconnect()
        callback.current?.()
      }
    }, { rootMargin: '0px 0px 400px 0px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [active, depKey, supported])

  if (!active) return null
  if (!supported) {
    return (
      <div className="see-more">
        <button type="button" className="btn-outline see-more__btn" onClick={() => callback.current?.()}>See more</button>
      </div>
    )
  }
  return <div ref={ref} className="auto-load" aria-hidden="true" style={{ height: 1, marginTop: 8, gridColumn: '1 / -1' }} />
}
