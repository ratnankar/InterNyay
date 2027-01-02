import { useRef, useState } from 'react'

const KEY = 'internyay.menuArrow'
const SLOP = 6
const KEEP_CLEAR = 160

const limit = () => Math.max(0, window.innerHeight - KEEP_CLEAR)
const clamp = value => Math.round(Math.min(limit(), Math.max(0, value)))

function read() {
  try {
    return Math.max(0, Number(localStorage.getItem(KEY)) || 0)
  } catch {
    return 0
  }
}

function save(value) {
  try {
    localStorage.setItem(KEY, String(value))
  } catch {
    return
  }
}

export default function useDraggableArrow() {
  const [offset, setOffset] = useState(read)
  const drag = useRef(null)
  const dragged = useRef(false)

  const end = () => {
    if (drag.current && dragged.current) save(drag.current.value)
    drag.current = null
  }

  return {
    style: { '--arrow-drag': `${offset}px` },
    onPointerDown: e => {
      dragged.current = false
      drag.current = { y: e.clientY, from: clamp(offset), value: offset }
      e.currentTarget.setPointerCapture?.(e.pointerId)
    },
    onPointerMove: e => {
      const current = drag.current
      if (!current) return
      const delta = e.clientY - current.y
      if (!dragged.current && Math.abs(delta) < SLOP) return
      dragged.current = true
      current.value = clamp(current.from + delta)
      setOffset(current.value)
    },
    onPointerUp: end,
    onPointerCancel: end,
    onClickCapture: e => {
      if (!dragged.current) return
      dragged.current = false
      e.preventDefault()
      e.stopPropagation()
    },
  }
}
