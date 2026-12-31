import { useCallback, useLayoutEffect, useRef, useState } from 'react'

const ROW_TRANSITION = 'opacity .12s ease, transform .12s cubic-bezier(.2, .8, .2, 1)'
const HELD_TRANSITION = 'opacity .12s ease'

function scrollParent(el) {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const overflow = getComputedStyle(p).overflowY
    if ((overflow === 'auto' || overflow === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return window
}

function shiftOf(el) {
  try { return new DOMMatrixReadOnly(getComputedStyle(el).transform).m42 } catch { return 0 }
}

export default function useDragReorder(keys, onCommit) {
  const [dragKey, setDragKey] = useState(null)
  const [order, setOrder] = useState(null)
  const keysRef = useRef(keys)
  keysRef.current = keys
  const commitRef = useRef(onCommit)
  commitRef.current = onCommit
  const orderRef = useRef(null)
  const rows = useRef({})
  const prevTops = useRef({})
  const followRef = useRef(null)
  const settled = useRef(true)

  useLayoutEffect(() => {
    settled.current = true
    const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = {}
    Object.entries(rows.current).forEach(([k, el]) => {
      const top = el.offsetTop
      next[k] = top
      const before = prevTops.current[k]
      if (dragKey === null || calm || k === dragKey || before === undefined || before === top) return
      const delta = before + shiftOf(el) - top
      if (Math.abs(delta) < 1) return
      el.style.transition = 'none'
      el.style.transform = `translateY(${delta}px)`
      void el.offsetHeight
      el.style.transition = ROW_TRANSITION
      el.style.transform = ''
    })
    prevTops.current = next
    if (followRef.current) followRef.current()
  })

  const rowRef = useCallback(key => el => {
    const k = String(key)
    if (el) rows.current[k] = el
    else delete rows.current[k]
  }, [])

  const ordered = (items, getKey) => {
    if (!order) return items
    const map = new Map(items.map(it => [String(getKey(it)), it]))
    if (map.size !== order.length || order.some(k => !map.has(k))) return items
    return order.map(k => map.get(k))
  }

  function startDrag(e, key) {
    if (orderRef.current) return
    if (e.button != null && e.button !== 0) return
    e.preventDefault()

    const moved = String(key)
    const heldEl = rows.current[moved]
    if (!heldEl) return
    const startKeys = keysRef.current.map(String)
    orderRef.current = startKeys
    setOrder(startKeys)
    setDragKey(moved)
    document.body.style.userSelect = 'none'
    document.body.style.webkitUserSelect = 'none'
    const noMenu = ev => ev.preventDefault()
    window.addEventListener('contextmenu', noMenu, true)
    window.addEventListener('selectstart', noMenu, true)
    window.addEventListener('dragstart', noMenu, true)

    const scroller = scrollParent(heldEl)
    let lastY = e.clientY
    const grab = e.clientY - heldEl.getBoundingClientRect().top

    const place = k => {
      const el = rows.current[k]
      if (!el) return null
      const r = el.getBoundingClientRect()
      const shift = shiftOf(el)
      return { top: r.top - shift, bottom: r.bottom - shift }
    }

    const follow = () => {
      const el = rows.current[moved]
      const list = orderRef.current
      if (!el || !list) return
      const me = place(moved)
      if (!me) return
      let wanted = lastY - grab
      const first = place(list[0]), last = place(list[list.length - 1])
      if (first) wanted = Math.max(wanted, first.top)
      if (last) wanted = Math.min(wanted, last.bottom - (me.bottom - me.top))
      el.style.transform = `translateY(${wanted - me.top}px)`
    }
    followRef.current = follow

    const reposition = () => {
      if (!orderRef.current || !settled.current) return
      const me = place(moved)
      if (!me) return
      const probe = lastY - grab + (me.bottom - me.top) / 2
      const list = [...orderRef.current]
      let at = list.indexOf(moved)
      const from = at
      const mid = k => { const p = place(k); return p ? (p.top + p.bottom) / 2 : null }
      while (at < list.length - 1) {
        const m = mid(list[at + 1])
        if (m === null || probe <= m) break
        ;[list[at], list[at + 1]] = [list[at + 1], list[at]]
        at++
      }
      while (at > 0) {
        const m = mid(list[at - 1])
        if (m === null || probe >= m) break
        ;[list[at], list[at - 1]] = [list[at - 1], list[at]]
        at--
      }
      if (at === from) return
      settled.current = false
      orderRef.current = list
      setOrder(list)
    }

    const onMove = ev => { lastY = ev.clientY; follow(); reposition() }

    const timer = setInterval(() => {
      const box = scroller === window ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect()
      const zone = 60
      let dy = 0
      if (lastY < box.top + zone) dy = -16
      else if (lastY > box.bottom - zone) dy = 16
      if (!dy) return
      if (scroller === window) window.scrollBy(0, dy)
      else scroller.scrollTop += dy
      follow()
      reposition()
    }, 30)

    const stop = glide => {
      clearInterval(timer)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey)
      document.body.style.userSelect = ''
      document.body.style.webkitUserSelect = ''
      window.removeEventListener('contextmenu', noMenu, true)
      window.removeEventListener('selectstart', noMenu, true)
      window.removeEventListener('dragstart', noMenu, true)
      followRef.current = null
      const el = rows.current[moved]
      if (el) {
        el.style.transition = glide ? ROW_TRANSITION : 'none'
        el.style.transform = ''
        if (!glide) { void el.offsetHeight; el.style.transition = ROW_TRANSITION }
      }
      setDragKey(null)
    }

    const onUp = () => {
      const final = orderRef.current
      orderRef.current = null
      stop(true)
      if (!final || final.join('\u0000') === startKeys.join('\u0000')) { setOrder(null); return }
      let result
      try { result = commitRef.current(startKeys, final, moved) } catch { result = null }
      if (result && typeof result.finally === 'function') result.finally(() => setOrder(null))
      else setOrder(null)
    }

    const onCancel = () => { orderRef.current = null; stop(false); setOrder(null) }
    const onKey = ev => { if (ev.key === 'Escape') onCancel() }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey)
  }

  const gripProps = key => ({
    onPointerDown: e => startDrag(e, key),
    onContextMenu: e => e.preventDefault(),
    onDragStart: e => e.preventDefault(),
    draggable: false,
    title: 'Press and hold, then drag up or down to move',
    'aria-label': 'Drag to reorder',
    style: { cursor: dragKey ? 'grabbing' : 'grab', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', WebkitTapHighlightColor: 'transparent' },
  })

  const rowStyle = key => (dragKey === String(key)
    ? { position: 'relative', zIndex: 2, opacity: 0.5, background: 'rgba(212,160,23,.18)', outline: '1.5px solid var(--color-gold)', transition: HELD_TRANSITION }
    : { opacity: 1, transition: ROW_TRANSITION })

  return { ordered, rowRef, gripProps, rowStyle }
}
