import { useLayoutEffect, useRef, useState } from 'react'
import { braceLayout } from '../utils/chipBrace'

const EMPTY = { offset: 0, path: '' }

export default function useChipBrace() {
  const chipsRef = useRef(null)
  const braceRef = useRef(null)
  const subChipsRef = useRef(null)
  const [layout, setLayout] = useState(EMPTY)

  useLayoutEffect(() => {
    const row = chipsRef.current
    const sub = subChipsRef.current
    const brace = braceRef.current
    const parent = row?.querySelector('[data-chip="disposed"]')
    const first = sub?.firstElementChild
    const last = sub?.lastElementChild
    if (!parent || !brace || !first || !last) return undefined

    const measure = () => {
      const box = sub.getBoundingClientRect()
      const style = window.getComputedStyle(sub)
      const left = box.left + (parseFloat(style.paddingLeft) || 0)
      const right = box.right - (parseFloat(style.paddingRight) || 0)
      const chip = parent.getBoundingClientRect()
      const center = chip.left + chip.width / 2
      const firstBox = first.getBoundingClientRect()
      const lastBox = last.getBoundingClientRect()
      const content = lastBox.right - firstBox.left
      const offset = Math.round(Math.max(0, Math.min(center - left - content / 2, right - left - content)))
      first.style.marginLeft = `${offset}px`

      const frame = brace.getBoundingClientRect()
      const path = braceLayout({
        width: frame.width,
        parent: center - frame.left,
        start: first.getBoundingClientRect().left + firstBox.width / 2 - frame.left,
        end: last.getBoundingClientRect().left + lastBox.width / 2 - frame.left
      })
      setLayout(prev => (prev.offset === offset && prev.path === path ? prev : { offset, path }))
    }

    measure()
    window.addEventListener('resize', measure)
    row.addEventListener('scroll', measure)
    sub.addEventListener('scroll', measure)
    document.fonts?.ready?.then(measure)
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    observer?.observe(row)
    observer?.observe(sub)
    return () => {
      window.removeEventListener('resize', measure)
      row.removeEventListener('scroll', measure)
      sub.removeEventListener('scroll', measure)
      observer?.disconnect()
    }
  })

  return { chipsRef, braceRef, subChipsRef, bracePath: layout.path }
}
