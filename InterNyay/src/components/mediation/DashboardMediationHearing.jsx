import { Fragment, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { navToPath } from '../../routes/paths'
import { formatDisplayDate } from '../../utils/dateUtils'
import Icon from '../common/Icon'
import { statusSlug } from '../misc/miscUtils'
import { formatTime, isMediationDisposed, mediationStatusText } from './mediationUtils'

export default function DashboardMediationHearing({ mediation: m, dateKey }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const hearing = (m.hearings || []).find(h => h.date === dateKey)
  const time = formatTime(hearing?.time)
  const mediator = hearing?.mediatorName || m.mediatorName
  const heard = isMediationDisposed(m) || m.hearingDate !== dateKey
  const caseLine = [m.caseTitle, m.caseNo].filter(Boolean).join(' • ')
  const pairs = [
    [['Title', m.title], ['Status', mediationStatusText(m)]],
    [['Date', formatDisplayDate(dateKey)], ['Time', time]],
    [['Mediator', mediator], ['Client', m.clientName]],
    [['Case', m.caseTitle], ['Case No', m.caseNo]],
    [['Court', m.court], ['District', m.district]],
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
              <span className="hearing-row__caret">{open ? '▾' : '▸'}</span>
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
          <table className="case-fields">
            <tbody>
              {pairs.map(pair => (
                <tr key={pair[0][0]}>
                  {pair.map(([label, value]) => (
                    <Fragment key={label}>
                      <th scope="row" className="case-fields__label">{label}</th>
                      <td className="case-fields__value">{value || '—'}</td>
                    </Fragment>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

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
