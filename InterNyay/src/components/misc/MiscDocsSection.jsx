import { useState } from 'react'
import { MISC_APP_NAME } from '../../constants/data'
import { groupMiscDocuments } from '../../utils/documentUtils'
import FitLabel from '../common/FitLabel'
import Icon from '../common/Icon'
import useOpenGrow from '../../hooks/useOpenGrow'
import Chevron from '../common/Chevron'

export default function MiscDocsSection({ docs, renderRow, open: openProp, onToggle, nested = false, flush = false }) {
  const [ownOpen, setOwnOpen] = useState(false)
  const controlled = onToggle !== undefined
  const open = controlled ? !!openProp : ownOpen
  const cardRef = useOpenGrow(open)
  const toggle = controlled ? onToggle : () => setOwnOpen(v => !v)
  const groups = groupMiscDocuments(docs)
  const count = groups.reduce((n, g) => n + g.docs.length, 0)

  if (count === 0) return null

  return (
    <div ref={cardRef} className={`exp-card exp-card--misc-docs${nested ? ' exp-card--nested u-mt-8' : ''}${flush ? ' exp-card--flush' : ''}${open ? ' exp-card--open' : ''}`}>
      <button type="button" className="exp-card__head" aria-expanded={open} onClick={toggle}>
        <div className="exp-card__avatar"><Icon name="folders" /></div>
        <div className="exp-card__titles">
          <p className="exp-card__primary"><FitLabel full={`${MISC_APP_NAME.full} Documents`} short={`${MISC_APP_NAME.short} Documents`} /></p>
          <p className="exp-card__secondary">
            {groups.length} application{groups.length !== 1 ? 's' : ''} • {count} file{count !== 1 ? 's' : ''}
          </p>
        </div>
        <span className="exp-card__arrow"><Chevron open={open} /></span>
      </button>

      {open && (
        <div className="exp-card__body">
          {groups.map(g => (
            <div key={g.id} className="misc-docs-group">
              <div className="misc-docs-group__head">
                <p className="misc-docs-group__name">{g.name}</p>
              </div>
              {g.docs.map(d => renderRow(d))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
