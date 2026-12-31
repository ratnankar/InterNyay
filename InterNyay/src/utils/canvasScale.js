const MAX_PIXELS = 4_000_000

export function canvasDensity(cssWidth, cssHeight) {
  const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2)
  const area = Math.max(1, cssWidth * cssHeight)
  return Math.max(1, Math.min(dpr, Math.sqrt(MAX_PIXELS / area)))
}
