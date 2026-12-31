import { useState } from 'react'
import { formatDisplayDate } from '../../utils/dateUtils'
import Icon from '../common/Icon'
import MiscNextHearingModal from './MiscNextHearingModal'

export default function MiscHearingUpdate({ app, onChange, beforeUpdate = null }) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <div className="hearing-history__next">
        <span className="hearing-history__next-label">Next Hearing</span>
        <strong className="hearing-history__next-date">{app.hearingDate ? formatDisplayDate(app.hearingDate) : '—'}</strong>
        {beforeUpdate}
        <button type="button" className="btn-outline btn-outline--sm" onClick={() => setOpen(true)}>
          <Icon name="edit" /> {app.hearingDate ? 'Update' : 'Add date'}
        </button>
      </div>

      {open && (
        <div onClick={e => e.stopPropagation()}>
          <MiscNextHearingModal app={app} onChange={onChange} onClose={() => setOpen(false)} />
        </div>
      )}
    </>
  )
}
