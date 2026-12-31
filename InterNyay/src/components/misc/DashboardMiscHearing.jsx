import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { navToPath } from '../../routes/paths'
import { caseCourtParts, roomLabel } from '../../constants/courts'
import { formatDisplayDate, isPastDate } from '../../utils/dateUtils'
import Facts from '../common/Facts'
import Icon from '../common/Icon'
import ShareButton from '../common/ShareButton'
import { miscShareFields } from '../../utils/shareText'
import CauseListRefreshButton from '../common/CauseListRefreshButton'
import { useApp } from '../../context/AppContext'
import { isDisposed, statusSlug } from './miscUtils'
import MiscHearingPanel from './MiscHearingPanel'
import Chevron from '../common/Chevron'

export default function DashboardMiscHearing({ app, dateKey, caseItem }) {
  const navigate = useNavigate()
  const { bumpHearings } = useApp()
  const [open, setOpen] = useState(false)

  const disposed = isDisposed(app)
  const heard = disposed || app.hearingDate !== dateKey
  const past = isPastDate(dateKey)
  const canLookUpCauseList = !!app.portalSynced && !heard && !past
  const causeListNo = (app.hearings || []).find(h => h.date === dateKey)?.causeListNo
    ?? (app.listingDate === dateKey ? app.causeListNo : null)
  const hasCauseListNo = causeListNo != null
  const { district, court } = caseCourtParts({ court: app.court, district: app.district })
  const fields = [
    ['Application', app.applicationType],
    ['Status', disposed && app.disposalOutcome ? `${app.status} - ${app.disposalOutcome}` : app.status],
    ['Case', app.caseTitle],
    ['Case No', app.caseNo],
    ...(app.portalSynced ? [['CNR No', app.cnrNo], ['Cause List No', hasCauseListNo ? causeListNo : '']] : []),
    ['Client', app.clientName],
    ['Court', court],
    ['District', district],
    ['Filing Date', app.filingDate ? formatDisplayDate(app.filingDate) : ''],
    ...(disposed ? [['Disposed Off On', app.disposedOn ? formatDisplayDate(app.disposedOn) : '']] : []),
  ].map(([label, value]) => ({ label, value }))
  const caseLine = [app.caseTitle, app.caseNo].filter(Boolean).join(' • ')

  return (
    <div className={`hearing-card hearing-card--misc${open ? ' hearing-card--expanded' : ''}`}>
      <div className="hearing-row" onClick={() => setOpen(v => !v)}>
        <div className="hearing-row__bar hearing-row__bar--misc" />

        <div className="hearing-row__body">
          <div className="hearing-row__heading">
            <p className="hearing-row__title">
              <span className="hearing-row__caret"><Chevron open={open} dir="right" /></span>
              {app.applicationType}
            </p>
            <span className={`misc-status misc-status--${statusSlug(app.status)}`}>{app.status}</span>
            {disposed && app.disposalOutcome && (
              <span className={`misc-status misc-status--${statusSlug(app.disposalOutcome)}`}>{app.disposalOutcome}</span>
            )}
            <span className="badge badge--nature">Misc. Application</span>
          </div>
          {!open && (
            <div className="hearing-row__chips">
              {(caseItem?.courtNo || app.courtNo) && <span className="hearing-row__court-no" title="Court number">Court No. {caseItem?.courtNo || app.courtNo}</span>}
              {app.portalSynced && hasCauseListNo && <span className="hearing-row__cause-list-no" title="Serial number in the cause list">Cause List No. {causeListNo}</span>}
              {canLookUpCauseList && (
                <CauseListRefreshButton caseId={app.caseId} dateKey={dateKey} hasNumber={hasCauseListNo} onDone={() => bumpHearings(app.caseId)} />
              )}
              {caseItem && roomLabel(caseItem) && <span className="hearing-row__file-no" title="Building and floor">{roomLabel(caseItem)}</span>}
              {app.fileNo && <span className="hearing-row__file-no" title="File number">File No. {app.fileNo}</span>}
            </div>
          )}
          {caseLine && <p className="hearing-row__meta">Filed in: <strong>{caseLine}</strong></p>}
        </div>

        <div className="hearing-row__side" data-no-compact>
          {heard && <span className="hearing-row__past" title="Heard on this date">Heard</span>}
          <ShareButton iconOnly title={app.caseTitle} getFields={() => miscShareFields(app)} />
        </div>
      </div>

      {open && (
        <div className="hearing-card__detail">
          <Facts detail items={fields} />

          <MiscHearingPanel app={app} />

          <div className="hearing-card__footer">
            {canLookUpCauseList && (
              <CauseListRefreshButton caseId={app.caseId} dateKey={dateKey} withLabel onDone={() => bumpHearings(app.caseId)} />
            )}
            <button type="button" className="btn-outline btn-outline--sm hearing-card__open"
              onClick={e => { e.stopPropagation(); navigate(navToPath('miscapps'), { state: { openId: app.id } }) }}>
              Open Application <Icon name="arrow-right" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
