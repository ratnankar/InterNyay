export const spring = (response, damping) => {
  const stiffness = (2 * Math.PI / response) ** 2
  return { type: 'spring', mass: 1, stiffness, damping: 2 * damping * Math.sqrt(stiffness) }
}

export const SMOOTH = spring(0.4, 1)
export const FLICK = spring(0.3, 0.8)
export const ENTER = spring(0.38, 1)
export const EXIT = spring(0.2, 1)
export const SHEET = spring(0.3, 0.9)

export const running = new WeakMap()

export const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function stopSpring(el) {
  const handle = running.get(el)
  if (!handle) return
  handle.stop()
  running.delete(el)
  el.style.scale = ''
  el.style.opacity = ''
}
