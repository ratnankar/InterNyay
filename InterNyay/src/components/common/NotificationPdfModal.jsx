import PdfViewerModal from './PdfViewerModal'
export default function NotificationPdfModal({ preview, onClose, top = false }) {
  return <PdfViewerModal viewer={preview} onClose={onClose} top={top} fileName={preview ? `${preview.title.slice(0, 40)}.pdf` : undefined} />
}
