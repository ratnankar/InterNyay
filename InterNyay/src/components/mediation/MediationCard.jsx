import { caseCourtParts } from '../../constants/courts'
import { formatDisplayDate, hearingCountdown } from '../../utils/dateUtils'
import Icon from '../common/Icon'
import { formatTime, isMediationDisposed, mediationAccent, mediationStatusText } from './mediationUtils'

function SummaryFields({ mediation: m }) {
  const { district, court } = caseCourtParts({ court: m.court, district: m.district })

  const rows = [
    { label: 'Case', value: m.caseTitle || 'Not linked', always: true },
    { label: 'Case No', value: m.caseNo },
    { label: 'Client', value: m.clientName },
    { label: 'Mediator', value: m.mediatorName },
    { label: 'Court', value: court },
    { label: 'District', value: district },
    { label: 'Disposed On', value: isMediationDisposed(m) && m.disposedOn ? formatDisplayDate(m.disposedOn) : '' },
  ].filter(f => f.always || (f.value !== '' && f.value != null))

  return (
    <div className="case-summary-fields">
      <dl className="case-summary-fields__col">
        {rows.map(f => (
          <div key={f.label} className="case-summary-fields__row">
            <dt className="case-summary-fields__label">{f.label}</dt>
            <dd className="case-summary-fields__value">{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function DateBox({ date, time }) {
  const countdown = hearingCountdown(date)
  const past = countdown?.tone === 'past'

  return (
    <div className="case-card__hearing">
      <span className="case-card__hearing-icon" aria-hidden="true"><Icon name="calendar" /></span>
      <div className="case-card__hearing-text">
        <p className="case-card__hearing-label">Next Mediation</p>
        <p className="case-card__hearing-date">{formatDisplayDate(date)}</p>
        {time && <p className="case-card__hearing-time">{formatTime(time)}</p>}
        {countdown && (
          <p className={`case-card__hearing-when case-card__hearing-when--${countdown.tone}`}>
            {past ? 'Update due' : countdown.text}
          </p>
        )}
      </div>
    </div>
  )
}

export default function MediationCard({ mediation: m, onOpen }) {
  const disposed = isMediationDisposed(m)

  return (
    <div
      className={`card case-card mediation-card mediation-card--${mediationAccent(m)}`}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(m)}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(m) } }}
    >
      <div className="case-card__header">
        <div className="case-card__left">
          <div className="case-card__meta-row">
            <span className="case-card__status">
              <span className="case-card__status-dot" aria-hidden="true" />
              {mediationStatusText(m)}
            </span>
          </div>

          <h3 className="case-card__title"><span>{m.title}</span></h3>

          <SummaryFields mediation={m} />
        </div>

        {!disposed && m.hearingDate && <DateBox date={m.hearingDate} time={m.hearingTime} />}
      </div>
    </div>
  )
}
