let pdfjsPromise
let sharedWorker

function startWorker(Ctor) {
  return new Promise((resolve, reject) => {
    let worker
    try { worker = new Ctor() } catch (e) { reject(e); return }
    const fail = e => { try { worker.terminate() } catch {} reject(e) }
    worker.addEventListener('error', fail, { once: true })
    setTimeout(() => { worker.removeEventListener('error', fail); resolve(worker) }, 400)
  })
}

async function createWorker() {
  try {
    const mod = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')
    return await startWorker(mod.default)
  } catch {}
  try {
    const mod = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&inline')
    return await startWorker(mod.default)
  } catch {}
  return null
}

export function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
      if (!sharedWorker) sharedWorker = await createWorker()
      if (sharedWorker) {
        pdfjs.GlobalWorkerOptions.workerPort = sharedWorker
      } else {
        try {
          const url = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
          pdfjs.GlobalWorkerOptions.workerSrc = url
        } catch {}
      }
      return pdfjs
    })().catch(e => {
      if (sharedWorker) {
        try { sharedWorker.terminate() } catch {}
        sharedWorker = undefined
      }
      pdfjsPromise = undefined
      throw e
    })
  }
  return pdfjsPromise
}
