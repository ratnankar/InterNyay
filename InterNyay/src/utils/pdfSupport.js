export function canEmbedPdf() {
  if (typeof navigator === 'undefined') return true
  if (navigator.pdfViewerEnabled === false) return false
  if (navigator.userAgentData?.mobile === true) return false
  if (/^(Android|iOS)$/i.test(navigator.userAgentData?.platform || '')) return false
  const ua = navigator.userAgent || ''
  if (/Android|iPhone|iPad|iPod|Mobile|CriOS|FxiOS|EdgiOS/i.test(ua)) return false
  if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return false
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) return false
  }
  return true
}
