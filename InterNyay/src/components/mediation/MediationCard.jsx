import { caseCourtParts } from '../../constants/courts'
import { formatDisplayDate, hearingCountdown } from '../../utils/dateUtils'
import CardIds from '../common/CardIds'
import CardStrip from '../common/CardStrip'
import Facts from '../common/Facts'
import Icon from '../common/Icon'
import { formatTime, isMediationDisposed, mediationAccent, mediationStatusText } from './mediationUtils'

function SummaryFields({ mediation: m }) {
  const { district, court } = caseCourtParts({ court: m.court, district: m.district })

  return (
    <>
      <CardIds caseNo={m.caseNo} />
      <Facts items={[
        { label: 'Case', value: m.caseTitle || 'Not linked', wide: true },
        { label: 'Client', value: m.clientName },
        { label: 'Mediator', value: m.mediatorName },
        { label: 'Court', value: court },
        { label: 'District', value: district },
      ]} />
    </>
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
        <p className="case-card__hearing-date">{[formatDisplayDate(date), formatTime(time)].filter(Boolean).join(', ')}</p>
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

        {!disposed && m.hearingDate
          ? <DateBox date={m.hearingDate} time={m.hearingTime} />
          : <CardStrip label={disposed ? 'Disposed Off' : 'Next Mediation'} value={disposed ? (m.disposedOn ? formatDisplayDate(m.disposedOn) : 'Date not recorded') : 'Not scheduled'} />}
      </div>
    </div>
  )
}
