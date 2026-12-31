import { useEffect, useState } from 'react'
import api from '../services/api'

export default function useNotificationPdf() {
  const [preview, setPreview] = useState(null)
  const [pdfError, setPdfError] = useState('')

  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview.url) }
  }, [preview])

  const viewPdf = (e, item) => {
    e?.stopPropagation()
    setPdfError('')
    api.notifications
      .preview(item.id)
      .then(url => setPreview({ url, title: item.title }))
      .catch(() => setPdfError('Could not open the PDF.'))
  }

  const closePreview = () => setPreview(null)

  return { preview, viewPdf, closePreview, pdfError, clearPdfError: () => setPdfError('') }
}
