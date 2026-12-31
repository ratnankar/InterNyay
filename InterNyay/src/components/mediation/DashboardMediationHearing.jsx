import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { navToPath } from '../../routes/paths'
import { formatDisplayDate } from '../../utils/dateUtils'
import Facts from '../common/Facts'
import Icon from '../common/Icon'
import { statusSlug } from '../misc/miscUtils'
import { formatTime, isMediationDisposed, mediationStatusText } from './mediationUtils'
import Chevron from '../common/Chevron'

export default function DashboardMediationHearing({ mediation: m, dateKey }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const hearing = (m.hearings || []).find(h => h.date === dateKey)
  const time = formatTime(hearing?.time)
  const mediator = hearing?.mediatorName || m.mediatorName
  const heard = isMediationDisposed(m) || m.hearingDate !== dateKey
  const caseLine = [m.caseTitle, m.caseNo].filter(Boolean).join(' • ')
  const fields = [
    { label: 'Title', value: m.title },
    { label: 'Status', value: mediationStatusText(m) },
    { label: 'Date', value: formatDisplayDate(dateKey) },
    { label: 'Time', value: time },
    { label: 'Mediator', value: mediator },
    { label: 'Client', value: m.clientName },
    { label: 'Case', value: m.caseTitle },
    { label: 'Case No', value: m.caseNo },
    { label: 'Court', value: m.court },
    { label: 'District', value: m.district },
  ]

  return (
    <div className={`hearing-card hearing-card--misc${open ? ' hearing-card--expanded' : ''}`}>
      <div className="hearing-row" onClick={() => setOpen(v => !v)}>
        <div className="hearing-row__bar hearing-row__bar--misc" />

        <div className="hearing-row__body">
          <div className="hearing-row__heading">
            <p className="hearing-row__title" role="button" tabIndex={0} aria-expanded={open}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setOpen(v => !v)
                }
              }}>
              <span className="hearing-row__caret"><Chevron open={open} dir="right" /></span>
              {m.title}
            </p>
            <span className={`misc-status misc-status--${statusSlug(m.status)}`}>{m.status}</span>
            <span className="badge badge--nature">Mediation</span>
          </div>
          {!open && (time || mediator) && (
            <div className="hearing-row__chips">
              {time && <span className="hearing-row__court-no">{time}</span>}
              {mediator && <span className="hearing-row__file-no">Mediator: {mediator}</span>}
            </div>
          )}
          {caseLine && <p className="hearing-row__meta">Filed in: <strong>{caseLine}</strong></p>}
        </div>

        <div className="hearing-row__side" data-no-compact>
          {heard && <span className="hearing-row__past" title="Heard on this date">Heard</span>}
        </div>
      </div>

      {open && (
        <div className="hearing-card__detail">
          <Facts detail items={fields} />

          {hearing?.note && <p className="mediation-hearing__note">{hearing.note}</p>}

          <div className="hearing-card__footer">
            <button type="button" className="btn-outline btn-outline--sm hearing-card__open"
              onClick={() => navigate(navToPath('miscapps'), { state: { mediationId: m.id } })}>
              Open Mediation <Icon name="arrow-right" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
