// Loads pdf.js only when a PDF is actually drawn by the app, so it is not part of the main bundle.
// The PDF worker is started as a normal same-site script file first. The old way (a worker built from an in-memory blob)
// is kept as a fallback only: iPhone Safari can refuse a blob worker that was released right after it was created,
// which left the viewer on "Loading PDF…" or an error. If no worker can be started at all, pdf.js runs without one
// (slower, but the PDF still opens).
let pdfjsPromise
let sharedWorker

// Starts a worker from a Vite worker module and gives up on it if it reports an error while starting
function startWorker(Ctor) {
  return new Promise((resolve, reject) => {
    let worker
    try { worker = new Ctor() } catch (e) { reject(e); return }
    const fail = e => { try { worker.terminate() } catch { /* ignore */ } reject(e) }
    worker.addEventListener('error', fail, { once: true })
    // An error in the first moments means the script did not load; after that the worker is trusted
    setTimeout(() => { worker.removeEventListener('error', fail); resolve(worker) }, 400)
  })
}

async function createWorker() {
  try {
    const mod = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')
    return await startWorker(mod.default)
  } catch { /* try the inline worker */ }
  try {
    const mod = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker&inline')
    return await startWorker(mod.default)
  } catch { /* no worker */ }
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
        // Last resort: let pdf.js load its worker script itself
        try {
          const url = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default
          pdfjs.GlobalWorkerOptions.workerSrc = url
        } catch { /* pdf.js falls back to running on the page */ }
      }
      return pdfjs
    })().catch(e => {
      if (sharedWorker) {
        try { sharedWorker.terminate() } catch { /* ignore */ }
        sharedWorker = undefined
      }
      pdfjsPromise = undefined
      throw e
    })
  }
  return pdfjsPromise
}
