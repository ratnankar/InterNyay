import { useState } from 'react'
import useOverlayClose from '../../hooks/useOverlayClose'
import CopyButton from '../common/CopyButton'
import Icon from '../common/Icon'
import ModalPortal from '../common/ModalPortal'
import { loadShareChoices, saveShareChoices, shareMessage } from '../../utils/shareText'

// Lets the user tick what to send, shows the exact message, and hands it to an app
export default function ShareModal({ title, fields, onClose }) {
  // Saved choices by field name. A field never ticked or unticked keeps its default
  const [choices, setChoices] = useState(loadShareChoices)
  const overlay = useOverlayClose(onClose)

  const isPicked = f => choices[f.label] ?? !f.off
  const picked = fields.filter(isPicked)
  const text = shareMessage(picked)
  const encoded = encodeURIComponent(text)
  const whatsappText = encodeURIComponent(shareMessage(picked, { bold: true }))

  const toggle = f => {
    const next = { ...choices, [f.label]: !isPicked(f) }
    setChoices(next)
    saveShareChoices(next)
  }

  // The phone's own share sheet (Telegram, SMS, etc). Closing the sheet is not an error
  const shareMore = () => navigator.share({ title, text }).catch(() => {})

  return (
    <ModalPortal>
      <div className="overlay" {...overlay}>
        <div className="modal share-modal" role="dialog" aria-label="Share case details">
          <div className="modal__header">
            <h2 className="modal__title">Share details</h2>
            <button type="button" aria-label="Close" title="Close" className="btn-icon" onClick={onClose}><Icon name="close" /></button>
          </div>

          <div className="share-modal__fields">
            {fields.map(f => (
              <label key={f.label}>
                <input type="checkbox" checked={isPicked(f)} onChange={() => toggle(f)} />
                {f.label}
              </label>
            ))}
          </div>

          <pre className="share-modal__preview">{text || 'Tick at least one detail to share.'}</pre>

          <div className="share-modal__actions" data-no-compact>
            <a className="btn-gold" target="_blank" rel="noopener noreferrer"
              href={text ? `https://api.whatsapp.com/send?text=${whatsappText}` : undefined} aria-disabled={!text}>
              <Icon name="chat" /> WhatsApp
            </a>
            <button type="button" className="btn-outline" disabled={!text}
              onClick={() => { window.location.href = `mailto:?subject=${encodeURIComponent(title || 'Case details')}&body=${encoded}` }}>
              <Icon name="mail" /> Email
            </button>
            {typeof navigator.share === 'function' && (
              <button type="button" className="btn-outline" disabled={!text} onClick={shareMore}><Icon name="share" /> More apps</button>
            )}
            {text && <CopyButton text={text} title="Copy details" className="btn-outline" />}
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
