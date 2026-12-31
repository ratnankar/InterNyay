import { canEmbedPdf } from './pdfSupport'
import { printPages } from './printPages'

export function printPdfUrl(url) {
  if (!url) return

  if (!canEmbedPdf()) {
    return printPages(url).catch(e => {
      console.warn('Printing the pages failed', e)
      window.open(url, '_blank')
    })
  }

  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'

  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    frame.remove()
  }

  frame.onload = () => {
    try {
      const win = frame.contentWindow
      win.focus()
      win.addEventListener('afterprint', cleanup)
      win.print()
    } catch (e) {
      console.warn('Printing from the hidden frame failed', e)
      window.open(url, '_blank')
      cleanup()
      return
    }
    setTimeout(cleanup, 5 * 60 * 1000)
  }

  frame.src = url
  document.body.appendChild(frame)
}
