import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import useOverlayClose from '../../hooks/useOverlayClose'
import Icon from './Icon'

export default function ImageViewer({ src, alt, caption, onClose }) {
  const overlayHandlers = useOverlayClose(onClose)

  useEffect(() => {
    function onKey(e) {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  if (!src) return null

  function onPhotoClick(e) {
    const img = e.currentTarget
    const { naturalWidth: nw, naturalHeight: nh } = img
    if (!nw || !nh) return
    const box = img.getBoundingClientRect()
    const fit = Math.min(box.width / nw, box.height / nh)
    const w = nw * fit
    const h = nh * fit
    const left = box.left + (box.width - w) / 2
    const top = box.top + (box.height - h) / 2
    const inside = e.clientX >= left && e.clientX <= left + w && e.clientY >= top && e.clientY <= top + h
    if (!inside) onClose()
  }

  return createPortal(
    <div className="image-viewer" role="dialog" aria-modal="true" aria-label={alt || 'Photo'} {...overlayHandlers}>
      <button
        type="button"
        aria-label="Close"
        title="Close"
        className="image-viewer__close"
        onClick={onClose}
      >
        <Icon name="close" />
      </button>
      <figure className="image-viewer__figure">
        <img className="image-viewer__img" src={src} alt={alt || 'Photo'} onClick={onPhotoClick} />
        {caption && <figcaption className="image-viewer__caption">{caption}</figcaption>}
      </figure>
    </div>,
    document.body
  )
}
