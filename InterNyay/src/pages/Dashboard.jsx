import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { navToPath } from '../routes/paths'
import useMediationsOn from '../hooks/useMediationsOn'
import DashboardMediationHearing from '../components/mediation/DashboardMediationHearing'
import Calendar from '../components/common/Calendar'
import Notifications from '../components/common/Notifications'
import CaseHearings from '../components/common/CaseHearings'
import { isClosedCase, caseAccentColor } from '../constants/data'
import { formatDisplayDate, isPastDate } from '../utils/dateUtils'
import CaseFields from '../components/common/CaseFields'
import HearingLink from '../components/common/HearingLink'
import { caseNatureOf } from '../utils/caseClassification'
import useHearingLeave from '../hooks/useHearingLeave'
import CauseListRefreshButton from '../components/common/CauseListRefreshButton'
import useMiscHearingsOn from '../hooks/useMiscHearingsOn'
import DashboardMiscHearing from '../components/misc/DashboardMiscHearing'
import { useMyCourts, roomLabel } from '../constants/courts'

import Icon from '../components/common/Icon'
import ShareButton from '../components/common/ShareButton'
import { caseShareFields } from '../utils/shareText'
import { greetingName } from '../utils/nameUtils'
import Chevron from '../components/common/Chevron'
import { HearingCards, Loading } from '../components/common/Skeletons'
function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

function dayWord(date) {
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOfDay(date) - startOfDay(new Date())) / 86400000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Tomorrow'
  return ''
}

const DashboardHeader = memo(function DashboardHeader({ userName }) {
  const titleRef = useRef(null)
  const [tooLong, setTooLong] = useState(false)
  const [viewWidth, setViewWidth] = useState(() => window.innerWidth)
  const shownName = greetingName(userName)
  useEffect(() => {
    const onResize = () => setViewWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useLayoutEffect(() => { setTooLong(false) }, [shownName, viewWidth])
  useLayoutEffect(() => {
    const el = titleRef.current
    if (el && !tooLong && el.scrollWidth > el.clientWidth + 1) setTooLong(true)
  }, [shownName, viewWidth, tooLong])

  return (
    <div className="page-header page-header--hero">
      <div className="page-header__main">
        <h1 className="page-title page-title--one-line" ref={titleRef}>{getGreeting()}, <span className="page-title__name">{(!tooLong && shownName) || 'Counsel'}</span></h1>
        <p className="page-subtitle">
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>
      <div className="dash-actions">
        <Link to={navToPath('notifications')} className="dash-bell" aria-label="Notifications" title="Notifications">
          <Icon name="bell" />
        </Link>
      </div>
    </div>
  )
})

export default function Dashboard() {
  const {
    cases, clients, calendarDate, calendarDateKey, todayCases,
    openCase,
    expandedHearingCaseId, setExpandedHearingCaseId,
    whatsappBusy, sendHearingReminder, toggleCaseReminders, caseRemindersOn, caseHasReminderNumber,
    openEditFee, currentUser, dataLoaded,
  } = useApp()

  const myPlaces = useMyCourts()
  const miscToday = useMiscHearingsOn(calendarDateKey)
  const mediationsToday = useMediationsOn(calendarDateKey)
  const sortedRows = useMemo(() => {
    const rank = new Map()
    myPlaces.forEach(p => { if (!rank.has(p.court)) rank.set(p.court, rank.size) })
    const rankOf = row => (rank.has(row.court) ? rank.get(row.court) : rank.size)
    const rows = [
      ...todayCases.map(c => ({ court: c.court || '', caseItem: c })),
      ...miscToday.map(a => ({ court: a.court || '', miscApp: a })),
      ...mediationsToday.map(m => ({ court: m.court || '', mediation: m })),
    ]
    return rows.sort((a, b) => {
      const byCourt = rankOf(a) - rankOf(b)
      return byCourt || a.court.localeCompare(b.court) || (a.caseItem ? 0 : 1) - (b.caseItem ? 0 : 1)
    })
  }, [todayCases, miscToday, mediationsToday, myPlaces])
  const showCourtHeadings = new Set(sortedRows.map(r => r.court)).size > 1

  const hearingTotal = todayCases.length + miscToday.length + mediationsToday.length

  const [hearingInfo, reloadHearingInfo] = useHearingLeave(calendarDate, todayCases)

  useEffect(() => {
    if (expandedHearingCaseId == null) return
    const el = document.getElementById(`hearing-card-${expandedHearingCaseId}`)
    if (el) el.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' })
  }, [expandedHearingCaseId, calendarDateKey])

  function toggleExpanded(caseId) {
    setExpandedHearingCaseId(expandedHearingCaseId === caseId ? null : caseId)
  }

  function openInCases(e, c) {
    e.stopPropagation()
    openCase(c)
  }

  return (
    <div>
      <DashboardHeader userName={currentUser?.name} />

      <div className="dashboard__grid">
        <div className="dashboard__main">

        <div className="card hearings-panel">
          <div className="hearings-panel__header">
            <h2 className="section-title">
              Hearings
              <span className="hearings-panel__date">
                {' '}— {dayWord(calendarDate)
                  ? `${dayWord(calendarDate)}, `
                  : `${calendarDate.toLocaleDateString('en-IN', { weekday: 'long' })}, `}
                {calendarDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
            </h2>
            <span className="hearings-panel__count">
              {hearingTotal} hearing{hearingTotal !== 1 ? 's' : ''}
            </span>
          </div>

          {!dataLoaded && hearingTotal === 0 ? (
            <Loading label="Loading hearings"><HearingCards /></Loading>
          ) : hearingTotal === 0 ? (
            <div className="empty-state">
              <div className="empty-state__icon"><Icon name="scale" duotone /></div>
              <p className="empty-state__desc">No hearings scheduled for {dayWord(calendarDate).toLowerCase() || 'this date'}</p>
            </div>
          ) : null}

          {sortedRows.map((row, index) => {
            const heading = showCourtHeadings && (index === 0 || sortedRows[index - 1].court !== row.court)
              ? (() => {
                  const courtCount = sortedRows.filter(r => r.court === row.court).length
                  return (
                    <div className="hearings-court" role="heading" aria-level={3}>
                      <span className="hearings-court__icon" aria-hidden="true"><Icon name="scale" /></span>
                      <span className="hearings-court__name" title={row.court || 'No court'}>{row.court || 'No court'}</span>
                      <span className="hearings-court__count">{courtCount} hearing{courtCount !== 1 ? 's' : ''}</span>
                    </div>
                  )
                })()
              : null

            if (row.mediation) {
              return (
                <Fragment key={`mediation-${row.mediation.id}`}>
                  {heading}
                  <DashboardMediationHearing mediation={row.mediation} dateKey={calendarDateKey} />
                </Fragment>
              )
            }
            if (row.miscApp) {
              return (
                <Fragment key={`misc-${row.miscApp.id}`}>
                  {heading}
                  <DashboardMiscHearing app={row.miscApp} dateKey={calendarDateKey}
                    caseItem={cases.find(x => String(x.id) === String(row.miscApp.caseId))} />
                </Fragment>
              )
            }

            const c = row.caseItem
            const info = hearingInfo[c.id]
            const causeListPast = isPastDate(calendarDateKey)
            const causeListNo = info?.causeListNo
            const hasCauseListNo = causeListNo != null && causeListNo !== ''
            const nature = caseNatureOf(c)
            const expanded = expandedHearingCaseId === c.id

            const scheduled = c.nextHearing === calendarDateKey
            const remindersOn = caseRemindersOn(c)
            const hasReminderNumber = caseHasReminderNumber(c)

            const natureBadge = nature ? <span className="badge badge--nature">{nature}</span> : null

            const heardTag = !scheduled && (
              <span className="hearing-row__past" title="Heard on this date; the case has since been listed for another day">
                Heard
              </span>
            )

            const reminderControls = scheduled && !isPastDate(calendarDateKey) && !isClosedCase(c) && (
              <>
                <button
                  type="button"
                  className={`wa-icon-btn wa-icon-btn--${remindersOn ? 'on' : 'off'}`}
                  aria-pressed={remindersOn}
                  aria-label="Automatic reminder"
                  title={!hasReminderNumber
                    ? 'No phone number saved — click to add one'
                    : remindersOn
                      ? 'Automatic reminder is ON for this case — click to turn it off'
                      : 'Automatic reminder is OFF for this case — click to turn it on'}
                  disabled={!!whatsappBusy[`case-${c.id}`]}
                  onClick={e => {
                    e.stopPropagation()
                    toggleCaseReminders(c)
                  }}
                >
                  <Icon name={remindersOn ? 'bell' : 'bell-off'} />
                </button>
                <button
                  className="btn-outline btn-outline--sm wa-remind-btn"
                  title="Send the client a WhatsApp reminder now"
                  disabled={!!whatsappBusy[`hearing-${c.id}`]}
                  onClick={e => {
                    e.stopPropagation()
                    sendHearingReminder(c)
                  }}
                >
                  <Icon name="chat" /> Remind
                </button>
              </>
            )

            const courtHeading = heading

            return (
              <Fragment key={c.id}>
              {courtHeading}
              <div id={`hearing-card-${c.id}`} className={`hearing-card${expanded ? ' hearing-card--expanded' : ''}`}>

                <div className="hearing-row" onClick={() => toggleExpanded(c.id)}>
                  <div className="hearing-row__bar" style={{ background: caseAccentColor(c) }} />

                  <div className="hearing-row__body">
                    <div className="hearing-row__heading">
                      <p className="hearing-row__title" role="button" tabIndex={0} aria-expanded={expanded}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleExpanded(c.id) } }}>
                        <span className="hearing-row__caret"><Chevron open={expanded} dir="right" /></span>
                        {c.title}
                      </p>
                      {natureBadge}
                      {c.caseType && (
                        <span className="hearing-row__case-type" title="Case type">{c.caseType}</span>
                      )}
                    </div>

                    {!expanded && (
                      <>
                        {c.court && !showCourtHeadings && (
                          <p className="hearing-row__meta">
                            Court: <strong>{c.court}</strong>
                          </p>
                        )}
                        <div className="hearing-row__chips">
                          {c.courtNo && (
                            <span className="hearing-row__court-no" title="Court number">
                              Court No. {c.courtNo}
                            </span>
                          )}
                          {roomLabel(c) && (
                            <span className="hearing-row__file-no" title="Building and floor">
                              {roomLabel(c)}
                            </span>
                          )}
                          {c.fileNo && (
                            <span className="hearing-row__file-no" title="File number">
                              File No. {c.fileNo}
                            </span>
                          )}
                          {hasCauseListNo && (
                            <span className="hearing-row__cause-list-no" title="Serial number in the cause list">
                              Cause List No. {causeListNo}
                            </span>
                          )}
                          {!causeListPast && !isClosedCase(c) && (
                            <CauseListRefreshButton caseId={c.id} dateKey={calendarDateKey} onDone={reloadHearingInfo} hasNumber={hasCauseListNo} />
                          )}
                        </div>
                        {info?.judgeName && (
                          <p className="hearing-row__judge">
                            Judge: <strong>{info.judgeName}</strong>
                          </p>
                        )}
                        {!isPastDate(calendarDateKey) && (info?.vcLink || c.vcLink) && (
                          <p className="hearing-row__vc">
                            <span className="hearing-row__vc-label">VC Link:</span> <HearingLink href={info?.vcLink || c.vcLink} />
                          </p>
                        )}
                      </>
                    )}

                    {info?.onLeave && (
                      <p className="hearing-row__leave">
                        <Icon name="warning" /> Judge is on leave
                        {info.leaveFrom && info.leaveTo && ` (${formatDisplayDate(info.leaveFrom)} – ${formatDisplayDate(info.leaveTo)})`}
                        {info.reason && ` · ${info.reason}`}
                      </p>
                    )}
                  </div>

                  <div className="hearing-row__side" data-no-compact>
                    {heardTag}
                    {reminderControls}
                    <ShareButton iconOnly title={c.title} getFields={() => caseShareFields(c)} />
                  </div>
                </div>

                {expanded && (
                  <div className="hearing-card__detail">
                    <CaseFields
                      caseItem={c}
                      clients={clients}
                      hearing={{ causeListNo, judgeName: info?.judgeName, vcLink: info?.vcLink }}
                      causeListAction={!causeListPast && !isClosedCase(c)
                        ? <CauseListRefreshButton caseId={c.id} dateKey={calendarDateKey} onDone={reloadHearingInfo} />
                        : null}
                      withLastHearing
                      hearingDate={calendarDateKey}
                    />

                    <CaseHearings caseItem={c} dashboard />

                    <div className="hearing-card__footer">
                      {(!isClosedCase(c) || c.feeType === 'STAGEWISE') && (
                      <button type="button"
                        className="btn-outline btn-outline--sm"
                        data-short="Fee"
                        onClick={e => {
                          e.stopPropagation()
                          openEditFee(
                            c,
                            c.feeType === 'STAGEWISE'
                              ? { readOnly: true }
                              : { focusDate: calendarDateKey }
                          )
                        }}
                      >
                        {c.feeType === 'STAGEWISE' ? <><Icon name="eye" /> View Fee</> : <><Icon name="money" /> Update Fee</>}
                      </button>
                      )}
                      <button type="button"
                        className="btn-outline btn-outline--sm hearing-card__open"
                        data-short="Cases"
                        onClick={e => openInCases(e, c)}
                      >
                        Open in Cases <Icon name="arrow-right" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
              </Fragment>
            )
          })}
        </div>

        </div>

        <div className="dashboard__side">
          <Calendar />
          <Notifications />
        </div>
      </div>
    </div>
  )
}