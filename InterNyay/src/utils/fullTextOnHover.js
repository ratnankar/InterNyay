import { useEffect } from 'react'

const AUTO = 'data-auto-title'

function isCut(el) {
  const style = getComputedStyle(el)
  const oneLine = style.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1
  const clamped = (style.webkitLineClamp && style.webkitLineClamp !== 'none') && el.scrollHeight > el.clientHeight + 1
  return oneLine || clamped
}

function sync(el) {
  const own = el.hasAttribute('title') && !el.hasAttribute(AUTO)
  if (own) return

  if (isCut(el)) {
    const text = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim()
    if (text) { el.setAttribute('title', text); el.setAttribute(AUTO, '') }
  } else if (el.hasAttribute(AUTO)) {
    el.removeAttribute('title')
    el.removeAttribute(AUTO)
  }
}

export function useFullTextOnHover() {
  useEffect(() => {
    const onOver = e => {
      let el = e.target instanceof Element ? e.target : null
      for (let i = 0; el && el !== document.body && i < 4; i += 1, el = el.parentElement) sync(el)
    }
    document.addEventListener('mouseover', onOver, true)
    return () => document.removeEventListener('mouseover', onOver, true)
  }, [])
}
