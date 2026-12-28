import { useState } from 'react'
import ShareModal from '../modals/ShareModal'
import Icon from './Icon'

// "Share" button with its window. getFields is called only when the window opens.
// iconOnly: just the share symbol, with no border or words (case cards and dashboard rows)
export default function ShareButton({ title, getFields, className = 'btn-outline btn-outline--sm', iconOnly = false }) {
  const [fields, setFields] = useState(null)

  return (
    <>
      {/* The button is not wrapped, so it sizes and shrinks like the other buttons in its row */}
      <button type="button" className={iconOnly ? 'share-icon' : className}
        onClick={e => { e.stopPropagation(); setFields(getFields()) }}
        aria-label={iconOnly ? 'Share' : undefined} title={iconOnly ? 'Share' : undefined}>
        <Icon name="share" />{!iconOnly && ' Share'}
      </button>
      {/* Clicks inside the window must not reach the card underneath either */}
      {fields && (
        <span hidden onClick={e => e.stopPropagation()}>
          <ShareModal title={title} fields={fields} onClose={() => setFields(null)} />
        </span>
      )}
    </>
  )
}
