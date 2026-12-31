import { useApp } from '../../context/AppContext'

import PdfViewerModal from './PdfViewerModal'
export default function DocPreviewModal() {
  const { docPreview, closeDocPreview } = useApp()

  return <PdfViewerModal viewer={docPreview} onClose={closeDocPreview} stacked fileName={docPreview?.title} />
}
