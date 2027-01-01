import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import { onLiveRefresh } from '../utils/liveRefresh'
import { useCourts, useCourtSelection, courtDistrictLabel, hasNamedDistricts, stateOf, courtsInState, firstCourtIn } from '../constants/courts'

import Icon from '../components/common/Icon'
import SearchInput from '../components/common/SearchInput'
import ImageViewer from '../components/common/ImageViewer'
import ArchiveTree from '../components/common/ArchiveTree'
import SeeMoreList from '../components/common/SeeMoreList'
import { getErrorMessage } from '../utils/errorMessages'
import { formatDate as isoDate, getDaysInMonth, getFirstDayOfMonth } from '../utils/dateUtils'
import { holidayCourtClass, holidayCourtLabel } from '../constants/holidays'
import { leavesByDate } from '../utils/leaveCounts'
import ModalPortal from '../components/common/ModalPortal'
import useSessionState from '../hooks/useSessionState'
import { sessionStore } from '../utils/sessionStore'
import usePersistedState from '../hooks/usePersistedState'
import { nameSearchMatches } from '../utils/judgeMatch'
import Chevron from '../components/common/Chevron'
import { WEEKDAYS, pad2 } from '../utils/text'
import { ErrorState, LoadingRows } from '../components/common/ListState'
import StateChips from '../components/common/StateChips'

const archiveEntryDate = e => e.monthStart

const STATUS_TEXT = { today: 'On leave today', upcoming: 'Upcoming leave', past: 'Leave ended' }

function formatDate(str) {
  if (!str) return '—'
  return new Date(str).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function parseDay(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(str || ''))
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}

function expandByMonth(j, status) {
  const from = parseDay(j.leaveFrom)
  const to = parseDay(j.leaveTo)
  if (!from || !to || to < from) return [{ ...j, status, monthStart: j.leaveFrom, entryKey: `${j.id}` }]

  const entries = []
  let cursor = new Date(from.getFullYear(), from.getMonth(), 1)
  while (cursor <= to) {
    const key = `${cursor.getFullYear()}-${pad2(cursor.getMonth() + 1)}-01`
    entries.push({
      ...j,
      status,
      monthStart: key,
      entryKey: `${j.id}|${key}`,
    })
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
  }
  return entries
}

function CourtFilter({ court, setCourt, district, setDistrict }) {
  const { courtNames, hierarchy, states, loaded } = useCourts()
  const rootRef = useRef(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    root.querySelectorAll('.qa-filter-btn.active').forEach(btn => {
      const row = btn.parentElement
      if (row && row.scrollWidth > row.clientWidth) {
        row.scrollLeft = Math.max(0, btn.offsetLeft - (row.clientWidth - btn.offsetWidth) / 2)
      }
    })
  }, [court, district, courtNames.length])

  const showDistricts = court !== 'All' && hasNamedDistricts(court)
  const state = court === 'All' ? '' : stateOf(court)
  const pickCourt = c => {
    setCourt(c)
    setDistrict(hierarchy[c][0])
  }

  return (
    <div className="qa-court-filter leave-filters" ref={rootRef}>
      {states.length > 1 && (
        <div className="leave-filters__group">
          <StateChips className="qa-filter-row leave-filters__row" states={states} value={state}
            onPick={s => { const c = firstCourtIn(s); if (c) pickCourt(c) }} />
        </div>
      )}
      <div className="leave-filters__group">
        <div className="qa-filter-row leave-filters__row" data-hscroll role="group" aria-label="Court">
          {!loaded && courtNames.length === 0
            ? [0, 1, 2, 3].map(i => <span key={i} className="leave-filters__skeleton" aria-hidden="true" />)
            : courtsInState(courtNames, state).map(c => (
              <button aria-pressed={!!(court === c)}
                key={c}
                type="button"
                className={`qa-filter-btn${court === c ? ' active' : ''}`}
                onClick={() => pickCourt(c)}
              >{c}</button>
            ))}
        </div>
      </div>

      {showDistricts && hierarchy[court].length > 1 && (
        <div className="leave-filters__group">
          <div className="qa-filter-row leave-filters__row" data-hscroll role="group" aria-label="District">
            {hierarchy[court].map(d => (
              <button aria-pressed={!!(district === d)}
                key={d}
                type="button"
                className={`qa-filter-btn qa-filter-btn--sub${district === d ? ' active' : ''}`}
                onClick={() => setDistrict(d)}
              >{d}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function JudgeAvatar({ photo, name, large, onView }) {
  const [failed, setFailed] = useState(false)
  const size = large ? ' leave-avatar--lg' : ''

  if (photo && !failed) {
    const img = <img src={photo} alt={name || 'Judge'} onError={() => setFailed(true)} />
    return onView ? (
      <button type="button" className={`leave-avatar leave-avatar--photo leave-avatar--zoom${size}`} title="View full size" onClick={onView}>
        {img}
      </button>
    ) : (
      <div className={`leave-avatar leave-avatar--photo${size}`}>{img}</div>
    )
  }

  return <div className={`leave-avatar${size}`}><Icon name="scale" /></div>
}

function JudgeLeaveDetailModal({ judge, status, onClose, onViewInList }) {
  const [viewPhoto, setViewPhoto] = useState(false)

  if (!judge) return null

  return (
    <ModalPortal>
      <div className="overlay" onClick={onClose}>
        <div className="modal modal--sm" onClick={e => e.stopPropagation()}>
          {viewPhoto && judge.photo && (
            <ImageViewer src={judge.photo} alt={judge.name} caption={judge.name} onClose={() => setViewPhoto(false)} />
          )}
          <div className="modal__header">
            <h2 className="modal__title">Judge on Leave</h2>
            <button type="button" aria-label="Close" title="Close" className="btn-icon" onClick={onClose}><Icon name="close" /></button>
          </div>

          <div className="qa-leave-detail">
            <div className="qa-leave-detail__head">
              <JudgeAvatar
                photo={judge.photo}
                name={judge.name}
                large
                onView={judge.photo ? () => setViewPhoto(true) : undefined}
              />
              <div>
                <p className="qa-leave-detail__name">{judge.name}</p>
                <p className="qa-leave-detail__court">{courtDistrictLabel(judge.court, judge.district)}</p>
              </div>
            </div>

            <dl className="qa-leave-detail__fields">
              <div className="qa-leave-detail__field">
                <dt>Status</dt>
                <dd>
                  <span className={`qa-tag ${status === 'today' ? 'qa-tag--leave' : 'qa-tag--muted'}`}>
                    {STATUS_TEXT[status]}
                  </span>
                </dd>
              </div>

              {judge.reason && (
                <div className="qa-leave-detail__field">
                  <dt>Reason</dt>
                  <dd>{judge.reason}</dd>
                </div>
              )}

              <div className="qa-leave-detail__field">
                <dt>Leave Period</dt>
                <dd>{formatDate(judge.leaveFrom)} – {formatDate(judge.leaveTo)}</dd>
              </div>
            </dl>
          </div>

          <div className="form-actions">
            <button type="button" className="btn-outline" onClick={onClose}>Close</button>
            <button type="button" className="btn-gold" onClick={() => onViewInList(judge.name)}>
              View in Judges List
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}

function LeaveCalendar({ leaves, holidays, onSelectJudge, todayList, upcomingList, renderToday, renderUpcoming, resetKey, searching }) {
  const todayStr = isoDate(new Date())
  const [viewDate, setViewDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [selected, setSelected] = useState(todayStr)

  const year  = viewDate.getFullYear()
  const month = viewDate.getMonth()

  const holidayByDate = useMemo(
    () => new Map((holidays || []).map(h => [h.date, h])),
    [holidays]
  )

  const byDay = useMemo(() => leavesByDate(leaves, holidays), [leaves, holidays])

  const goMonth = delta => setViewDate(new Date(year, month + delta, 1))
  const goToday = () => {
    setViewDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
    setSelected(todayStr)
  }

  const dayLeaves  = byDay.get(selected) || []
  const dayHoliday = holidayByDate.get(selected)
  const selectedDate = parseDay(selected)
  const isSundaySel  = selectedDate?.getDay() === 0

  const countedTodayIds = new Set((byDay.get(todayStr) || []).map(({ j }) => j.id))
  const visibleToday    = todayList.filter(j => countedTodayIds.has(j.id))

  return (
    <div className="leave-cal">
      <div className="leave-cal__grid-wrap card calendar">
        <div className="calendar__header">
          <span className="calendar__month-label">
            {viewDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
          </span>
          <div className="calendar__nav">
            <button type="button" className="btn-outline calendar__nav-btn" onClick={goToday} title="Go to today">Today</button>
            <button type="button" className="btn-outline calendar__nav-btn" aria-label="Previous month" onClick={() => goMonth(-1)}><Chevron dir="left" /></button>
            <button type="button" className="btn-outline calendar__nav-btn" aria-label="Next month" onClick={() => goMonth(1)}><Chevron dir="right" /></button>
          </div>
        </div>

        <div className="calendar__dow-grid">
          {WEEKDAYS.map((d, i) => (
            <div key={d} className={`calendar__dow${i === 0 ? ' calendar__dow--sunday' : ''}`}>{d}</div>
          ))}
        </div>

        <div className="calendar__days-grid">
          {Array(getFirstDayOfMonth(year, month)).fill(null).map((_, i) => <div key={`e${i}`} />)}

          {Array(getDaysInMonth(year, month)).fill(null).map((_, i) => {
            const day = i + 1
            const d   = new Date(year, month, day)
            const ds  = isoDate(d)
            const count   = byDay.get(ds)?.length || 0
            const holiday = holidayByDate.get(ds)
            const isSun   = d.getDay() === 0
            const level = count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : 3

            const cls = [
              'cal-day',
              ds === selected ? 'cal-day--selected' : '',
              ds !== selected && ds === todayStr ? 'cal-day--today' : '',
              count && ds !== selected ? `cal-day--leave cal-day--leave-l${level}` : '',
              holiday && ds !== selected ? `cal-day--holiday cal-day--holiday-${holidayCourtClass(holiday)}` : '',
              ds !== selected && !holiday && isSun ? 'cal-day--sunday' : '',
              count && holiday && ds !== selected ? 'cal-day--leave-holiday' : '',
            ].filter(Boolean).join(' ')

            return (
              <button
                key={day}
                type="button"
                className={cls}
                aria-pressed={ds === selected}
                title={
                  count ? `${count} judge${count === 1 ? '' : 's'} on leave${holiday ? ` — ${holiday.label} holiday` : ''}`
                  : holiday ? `${holiday.label} — ${holidayCourtLabel(holiday)} holiday`
                  : isSun ? 'Sunday' : undefined
                }
                onClick={() => setSelected(ds)}
              >
                {day}
                {count > 0 && <span className="cal-day__count cal-day__count--leave">{count}</span>}
              </button>
            )
          })}
        </div>

        <div className="calendar__legend" aria-label="Calendar key">
          <span className="calendar__legend-item"><span className="holiday-swatch holiday-swatch--district" /> District Court holiday</span>
          <span className="calendar__legend-item"><span className="holiday-swatch holiday-swatch--high" /> High Court holiday</span>
          <span className="calendar__legend-item"><span className="holiday-swatch holiday-swatch--both" /> Both</span>
        </div>
      </div>

      <div className="leave-cal__day-panel">
        <div className="qa-section-header leave-cal__day-title">
          <span>
            {selectedDate
              ? selectedDate.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
              : selected}
            {selected === todayStr ? ' — Today' : ` (${dayLeaves.length})`}
          </span>
        </div>

        {dayHoliday && (
          <div className={`calendar__selected-holiday calendar__selected-holiday--${holidayCourtClass(dayHoliday)}`}>
            <span className="calendar__selected-holiday-dot" />
            <div>
              <p className="calendar__selected-holiday-label">{dayHoliday.label}</p>
              <p className="calendar__selected-holiday-court">{holidayCourtLabel(dayHoliday)} holiday</p>
            </div>
          </div>
        )}
        {!dayHoliday && isSundaySel && <p className="qa-empty">Sunday — courts are closed.</p>}

        {selected === todayStr ? <>
          <div className="qa-section-header">
            <span className="qa-dot qa-dot--red" />
            <span>On Leave Today ({visibleToday.length})</span>
          </div>
          {visibleToday.length === 0
            ? <p className="qa-empty">{searching ? 'No matching judges on leave today.' : 'No judges on leave today.'}</p>
            : (
              <SeeMoreList items={visibleToday} step={20} resetKey={`today|${resetKey}`}>
                {shown => shown.map(renderToday)}
              </SeeMoreList>
            )}

          <div className="qa-section-header qa-section-header--spaced">
            <span className="qa-dot qa-dot--amber" />
            <span>Upcoming Leave ({upcomingList.length})</span>
          </div>
          {upcomingList.length === 0
            ? <p className="qa-empty">{searching ? 'No matching upcoming leave.' : 'No upcoming leave.'}</p>
            : (
              <SeeMoreList items={upcomingList} step={20} resetKey={`upcoming|${resetKey}`}>
                {shown => shown.map(renderUpcoming)}
              </SeeMoreList>
            )}
        </> : (dayLeaves.length === 0
          ? <p className="qa-empty">No judges on leave on this day.</p>
          : (
            <SeeMoreList items={dayLeaves} step={20} resetKey={`cal|${selected}`}>
              {shown => shown.map(({ j, status }) => (
                <div
                  className="qa-row qa-row--clickable"
                  key={j.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectJudge(j, status)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectJudge(j, status) }
                  }}
                >
                  <div className="qa-row__left">
                    <JudgeAvatar photo={j.photo} name={j.name} />
                    <div>
                      <p className="qa-row__primary">{j.name}</p>
                      <p className="qa-row__secondary">{courtDistrictLabel(j.court, j.district)}</p>
                    </div>
                  </div>
                  <div className="qa-row__tags">
                    {j.reason && <span className="qa-tag qa-tag--leave">{j.reason}</span>}
                    <span className="qa-tag qa-tag--muted">{formatDate(j.leaveFrom)} – {formatDate(j.leaveTo)}</span>
                  </div>
                </div>
              ))}
            </SeeMoreList>
          ))}
      </div>
    </div>
  )
}

function JudgesOnLeaveBody({ onSelectJudge }) {
  const { court, setCourt, district, setDistrict, ready } = useCourtSelection('judges_leave', { untilReload: true })
  const { holidays, currentUser } = useApp()
  const [query,      setQuery]      = useSessionState('judges_leave_query', '')
  const [result,     setResult]     = useState(null)
  const [failure,    setFailure]    = useState(null)
  const [detail,     setDetail]     = useState(null)
  const [view,       setView]       = usePersistedState('judges_leave_view', 'current', ['current', 'archive'])

  const cacheKey = `${currentUser?.id ?? 'guest'}:judges_leave_data:${court}|${district}`
  const data     = result?.key === cacheKey ? result.data : sessionStore.get(cacheKey) ?? null
  const error    = !data && failure?.key === cacheKey ? failure.message : null
  const loading  = !data && !error

  const fetchData = useCallback(async () => {
    setFailure(null)
    try {
      const response = await api.quickAccess.getJudgesOnLeave({
        court:  court  !== 'All' ? court  : undefined,
        district:  district  !== 'All' ? district  : undefined,
      })
      sessionStore.set(cacheKey, response)
      setResult({ key: cacheKey, data: response })
    } catch (e) {
      setFailure({ key: cacheKey, message: getErrorMessage(e, "We couldn't load the judges on leave. Please try again.") })
    }
  }, [court, district, cacheKey])

  useEffect(() => { if (ready) fetchData() }, [fetchData, ready])
  useEffect(() => onLiveRefresh(() => { if (ready) fetchData() }), [fetchData, ready])

  const matchesQuery = useCallback((j) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return [j.name, j.court, j.district, j.reason]
      .filter(Boolean)
      .some(v => v.toLowerCase().includes(q))
      || nameSearchMatches(query, j.name)
  }, [query])

  const makeRow = status => (j) => (
    <div
      className="qa-row qa-row--clickable"
      key={j.id}
      role="button"
      tabIndex={0}
      onClick={() => setDetail({ judge: j, status })}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          setDetail({ judge: j, status })
        }
      }}
    >
      <div className="qa-row__left">
        <JudgeAvatar photo={j.photo} name={j.name} />
        <div>
          <p className="qa-row__primary">{j.name}</p>
          <p className="qa-row__secondary">
            {courtDistrictLabel(j.court, j.district)}
          </p>
        </div>
      </div>
      <div className="qa-row__tags">
        {j.reason && <span className="qa-tag qa-tag--leave">{j.reason}</span>}
        <span className="qa-tag qa-tag--muted">{formatDate(j.leaveFrom)} – {formatDate(j.leaveTo)}</span>
      </div>
    </div>
  )

  const RowToday    = makeRow('today')
  const RowUpcoming = makeRow('upcoming')

  const RowArchive = (e) => {
    const reference = e.status !== 'past'
    return (
      <div
        className="qa-row qa-row--clickable"
        key={e.entryKey}
        role="button"
        tabIndex={0}
        onClick={() => setDetail({ judge: e, status: e.status })}
        onKeyDown={ev => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault()
            setDetail({ judge: e, status: e.status })
          }
        }}
      >
        <div className="qa-row__left">
          <JudgeAvatar photo={e.photo} name={e.name} />
          <div>
            <p className="qa-row__primary">{e.name}</p>
            <p className="qa-row__secondary">{courtDistrictLabel(e.court, e.district)}</p>
          </div>
        </div>
        <div className="qa-row__tags">
          {reference && (
            <span className={`qa-tag ${e.status === 'today' ? 'qa-tag--leave' : 'qa-tag--muted'}`}>
              {e.status === 'today' ? 'On leave now' : 'Upcoming'}
            </span>
          )}
          {e.reason && <span className="qa-tag qa-tag--leave">{e.reason}</span>}
          <span className="qa-tag qa-tag--muted">
            {formatDate(e.leaveFrom)} – {formatDate(e.leaveTo)}
          </span>
        </div>
      </div>
    )
  }

  const today    = (data?.onLeaveToday || []).filter(matchesQuery)
  const upcoming = (data?.upcoming     || []).filter(matchesQuery)
  const past     = (data?.past         || []).filter(matchesQuery)

  const archiveEntries = useMemo(() => {
    const all = [
      ...past.map(j => ({ j, status: 'past' })),
      ...today.map(j => ({ j, status: 'today' })),
      ...upcoming.map(j => ({ j, status: 'upcoming' })),
    ].sort((a, b) =>
      String(b.j.leaveFrom).localeCompare(String(a.j.leaveFrom)) ||
      String(a.j.name).localeCompare(String(b.j.name)))
    return all.flatMap(({ j, status }) => expandByMonth(j, status))
  }, [past, today, upcoming])
  const archiveLeaveCount = past.length + today.length + upcoming.length
  const calendarLeaves = useMemo(() => [
    ...past.map(j => ({ j, status: 'past' })),
    ...today.map(j => ({ j, status: 'today' })),
    ...upcoming.map(j => ({ j, status: 'upcoming' })),
  ], [past, today, upcoming])
  const now = new Date()
  const currentMonthKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`

  return (
    <div className="leave-page">
      <div className="list-toolbar">
        <SearchInput
          aria-label="Search judges on leave"
          placeholder="Search by judge name, court, district or reason"
          value={query}
          onChange={setQuery}
        />
      </div>

      <div className="leave-filterbar">
        <CourtFilter court={court} setCourt={setCourt} district={district} setDistrict={setDistrict} />

        <button
          type="button"
          className="qa-filter-btn leave-filterbar__archive"
          onClick={() => setView(view === 'archive' ? 'current' : 'archive')}
        >
          {view === 'archive' ? '← Back to calendar' : `Leave archive${data ? ` (${archiveLeaveCount})` : ''}`}
        </button>
      </div>

      {loading ? <LoadingRows /> : error ? <ErrorState message={error} onRetry={fetchData} /> : <>
        {court === 'Rouse Avenue' && (
          <p className="qa-empty u-mb-12">
            Rouse Avenue publishes no leave list of its own. These are the judges
            on the Central and New Delhi lists who also sit at Rouse Avenue,
            matched against the Rouse Avenue Judges List.
          </p>
        )}

        {view === 'current' && (
          <LeaveCalendar
            leaves={calendarLeaves}
            holidays={holidays}
            onSelectJudge={(judge, status) => setDetail({ judge, status })}
            todayList={today}
            upcomingList={upcoming}
            renderToday={RowToday}
            renderUpcoming={RowUpcoming}
            resetKey={`${court}|${district}|${query}`}
            searching={!!query.trim()}
          />
        )}

        {view === 'archive' && <>
          <div className="qa-section-header qa-section-header--spaced">
            <span className="qa-dot qa-dot--grey" />
            <span>Leave Archive ({archiveLeaveCount})</span>
          </div>
          <p className="qa-empty u-mb-12">
            A leave appears under every month it covers.
          </p>
          {archiveEntries.length === 0
            ? <p className="qa-empty">{query.trim() ? 'No matching leave in the archive.' : 'No leave in the archive.'}</p>
            : (
              <ArchiveTree
  stateKey="judges_leave"
                items={archiveEntries}
                getDate={archiveEntryDate}
                forceOpen={!!query.trim()}
                defaultMonth={currentMonthKey}
                renderItems={monthItems => (
                  <SeeMoreList items={monthItems} step={25} resetKey={query.trim()}>
                    {shown => shown.map(RowArchive)}
                  </SeeMoreList>
                )}
              />
            )}
        </>}
      </>}

      <JudgeLeaveDetailModal
        judge={detail?.judge}
        status={detail?.status}
        onClose={() => setDetail(null)}
        onViewInList={name => {
          setDetail(null)
          onSelectJudge?.(name)
        }}
      />
    </div>
  )
}

export default function JudgesOnLeavePage() {
  const { setActiveNav, setJudgeLeaveJumpQuery } = useApp()

  const jumpToJudgesList = name => {
    setJudgeLeaveJumpQuery(name)
    setActiveNav('quickaccess')
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Judges on Leave</h1>
          <p className="page-subtitle">Current, upcoming &amp; past judicial leave — District Courts</p>
        </div>
      </div>

      <div className="qa-panel card">
        <div className="qa-panel__body">
          <JudgesOnLeaveBody onSelectJudge={jumpToJudgesList} />
        </div>
      </div>
    </div>
  )
}