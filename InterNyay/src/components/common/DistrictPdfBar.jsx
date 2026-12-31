import { useEffect, useState } from 'react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { PDF_SECTIONS } from '../../constants/pdfSections'
import usePdfViewer from '../../hooks/usePdfViewer'
import PdfViewerModal from './PdfViewerModal'

import Icon from './Icon'
import { getErrorMessage } from '../../utils/errorMessages'
import { formatDay } from '../../utils/dateUtils'
export default function DistrictPdfBar({ section, district }) {
  const { addToast } = useApp()
  const meta = PDF_SECTIONS[section]

  const [pdfs, setPdfs] = useState({})
  const viewer = usePdfViewer()

  useEffect(() => {
    let alive = true
    api.districtPdfs.list(meta.value)
      .then(rows => {
        if (!alive) return
        const map = {}
        ;(Array.isArray(rows) ? rows : []).forEach(r => { map[r.district] = r })
        setPdfs(map)
      })
      .catch(() => {})
    return () => { alive = false }
  }, [meta])

  const pdf = pdfs[district]
  if (!pdf) return null

  const open = async () => {
    try {
      await viewer.open(() => api.districtPdfs.fileUrl(meta.value, district), `${meta.label} — ${district}`)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not open the PDF'), 'error')
    }
  }

  return (
    <>
      <div className="qa-pdf-bar">
        <span className="qa-pdf-bar__label">
          <Icon name="pdf" /> {district} — {meta.label} PDF
          {pdf.updatedAt && <span className="qa-pdf-bar__meta">updated {formatDay(pdf.updatedAt)}</span>}
        </span>
        <button type="button" className="btn-outline btn-outline--sm" onClick={open}>View</button>
      </div>
      <PdfViewerModal viewer={viewer.viewer} onClose={viewer.close} />
    </>
  )
}
