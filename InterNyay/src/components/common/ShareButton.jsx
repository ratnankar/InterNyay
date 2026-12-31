import { useState } from 'react'
import ShareModal from '../modals/ShareModal'
import Icon from './Icon'

export default function ShareButton({ title, getFields, iconOnly = false }) {
  const [fields, setFields] = useState(null)

  return (
    <>
      <button type="button" className={iconOnly ? 'share-icon' : 'btn-outline btn-outline--sm'}
        onClick={e => { e.stopPropagation(); setFields(getFields()) }}
        aria-label={iconOnly ? 'Share' : undefined} title={iconOnly ? 'Share' : undefined}>
        <Icon name="share" />{!iconOnly && ' Share'}
      </button>
      {fields && (
        <span hidden onClick={e => e.stopPropagation()}>
          <ShareModal title={title} fields={fields} onClose={() => setFields(null)} />
        </span>
      )}
    </>
  )
}
