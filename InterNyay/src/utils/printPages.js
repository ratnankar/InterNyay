import { loadPdfjs } from './pdfjsLoader'
import { canvasDensity } from './canvasScale'
import '../styles/components/print-sheet.css'

const PRINT_SCALE = 2
const MAX_PIXELS = 4_000_000

let discard = () => {}
let pending = null

const toImage = async blob => {
  const image = new Image()
  image.src = URL.createObjectURL(blob)
  await image.decode()
  return image
}

async function renderPdf(data) {
  const pdfjs = await loadPdfjs()
  const task = pdfjs.getDocument({ data, isEvalSupported: false, enableXfa: true })
  const images = []
  try {
    const pdf = await task.promise
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number)
      const { width, height } = page.getViewport({ scale: 1 })
      const scale = Math.min(PRINT_SCALE * canvasDensity(1, 1), Math.sqrt(MAX_PIXELS / (width * height)))
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      await page.render({ canvasContext: canvas.getContext('2d'), viewport, intent: 'print' }).promise
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92))
      canvas.width = 0
      canvas.height = 0
      if (!blob) throw new Error('Page could not be drawn')
      images.push(await toImage(blob))
    }
  } finally {
    task.destroy()
  }
  return images
}

async function run(url) {
  discard()
  const blob = await (await fetch(url)).blob()
  const images = blob.type.startsWith('image/')
    ? [await toImage(blob)]
    : await renderPdf(new Uint8Array(await blob.arrayBuffer()))

  const sheet = document.createElement('div')
  sheet.className = 'print-sheet'
  images.forEach(image => {
    const page = document.createElement('div')
    page.className = 'print-sheet__page'
    image.className = 'print-sheet__image'
    image.alt = ''
    image.style.setProperty('--sheet-ratio', image.naturalWidth / image.naturalHeight)
    page.appendChild(image)
    sheet.appendChild(page)
  })

  discard = () => {
    document.removeEventListener('pointerdown', discard, true)
    document.body.classList.remove('is-printing-sheet')
    images.forEach(image => URL.revokeObjectURL(image.src))
    sheet.remove()
  }

  document.body.appendChild(sheet)
  document.body.classList.add('is-printing-sheet')
  window.print()
  document.addEventListener('pointerdown', discard, true)
}

export function printPages(url) {
  pending ||= run(url).finally(() => { pending = null })
  return pending
}
