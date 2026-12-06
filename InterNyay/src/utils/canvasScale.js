// Screen-density scale for a PDF page canvas, kept under a pixel budget.
// iPhones and iPads stop drawing (blank pages, or the tab reloads) when the canvases together use too much memory,
// which a zoomed or long PDF easily does at 2x density. This lowers the density just enough to stay inside the budget.
const MAX_PIXELS = 4_000_000 // per page canvas (about 16 MB)

export function canvasDensity(cssWidth, cssHeight) {
  const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2)
  const area = Math.max(1, cssWidth * cssHeight)
  return Math.max(1, Math.min(dpr, Math.sqrt(MAX_PIXELS / area)))
}
