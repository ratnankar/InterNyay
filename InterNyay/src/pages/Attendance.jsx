import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import Icon from '../components/common/Icon'
import { getErrorMessage } from '../utils/errorMessages'
import { onLiveRefresh } from '../utils/liveRefresh'
import { confirmDialog } from '../utils/confirmDialog'
import { formatDate, formatDisplayDate } from '../utils/dateUtils'
import {
  ATTENDANCE_STATUSES, addDays, buildCsv, daysOfMonth, indexByAssociate, initials, leadingBlanks, monthKeyOf, monthLabel,
  shiftMonth, statusInfo, summarize, weekdayOf,
} from '../utils/attendance'

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SEARCH_THRESHOLD = 6

// Same arrow in every button, drawn in the button's own text colour
function Chevron({ dir }) {
  return (
    <svg className="attendance-chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
      <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function MonthNav({ month, onChange }) {
  const currentMonth = monthKeyOf(new Date())
  const isCurrent = month === currentMonth
  return (
    <div className="attendance-month">
      <button
        type="button"
        className={`btn-outline attendance-month__today${isCurrent ? ' is-hidden' : ''}`}
        onClick={() => onChange(currentMonth)}
        tabIndex={isCurrent ? -1 : 0}
        aria-hidden={isCurrent}
      >
        This month
      </button>
      <button type="button" className="btn-outline attendance-iconbtn" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>
        <Chevron dir="left" />
      </button>
      <span className="attendance-month__label" aria-live="polite">{monthLabel(month)}</span>
      <button type="button" className="btn-outline attendance-iconbtn" aria-label="Next month" onClick={() => onChange(shiftMonth(month, 1))}>
        <Chevron dir="right" />
      </button>
    </div>
  )
}

function Legend() {
  return (
    <ul className="attendance-legend" aria-label="Legend">
      {ATTENDANCE_STATUSES.map(s => (
        <li key={s.key} className="attendance-legend__item">
          <span className={`attendance-code attendance-code--${s.tone}`}>{s.short}</span>
          {s.label}
        </li>
      ))}
    </ul>
  )
}

function StatusBadge({ status }) {
  const info = statusInfo(status)
  if (!info) return <span className="attendance-badge attendance-badge--none">Not marked</span>
  return <span className={`attendance-badge attendance-badge--${info.tone}`}>{info.label}</span>
}

function Meter({ percent }) {
  return (
    <span className="attendance-meter-wrap">
      <progress className="attendance-meter" max="100" value={percent ?? 0} aria-label="Attendance" />
      <span>{percent === null ? '—' : `${percent}%`}</span>
    </span>
  )
}

function SummaryCards({ summary, loading }) {
  return (
    <div className={`txn-summary-row attendance-stats${loading ? ' is-loading' : ''}`}>
      <div className="stat-card">
        <p className="stat-card__label">Present</p>
        <p className="stat-card__value stat--active">{summary.present}</p>
      </div>
      <div className="stat-card">
        <p className="stat-card__label">Half day</p>
        <p className="stat-card__value stat--navy">{summary.halfDay}</p>
      </div>
      <div className="stat-card">
        <p className="stat-card__label">Leave</p>
        <p className="stat-card__value stat--navy">{summary.leave}</p>
      </div>
      <div className="stat-card">
        <p className="stat-card__label">Absent</p>
        <p className="stat-card__value stat--due">{summary.absent}</p>
      </div>
      <div className="stat-card">
        <p className="stat-card__label">Attendance</p>
        <p className="stat-card__value stat--navy">{summary.percent === null ? '—' : `${summary.percent}%`}</p>
      </div>
    </div>
  )
}

function RetryNotice({ error, onRetry }) {
  return (
    <div role="alert">
      <p className="account-modal__error">{error}</p>
      <button type="button" className="btn-outline" onClick={onRetry}>Try again</button>
    </div>
  )
}

function useMonthRecords(month) {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestRef = useRef(0)
  const cacheRef = useRef(new Map())

  const load = useCallback(async (silent = false) => {
    const id = ++requestRef.current
    if (!silent) { setLoading(true); setError('') }
    try {
      const rows = await api.attendance.month(month)
      const list = Array.isArray(rows) ? rows : []
      cacheRef.current.set(month, list)
      if (id === requestRef.current) setRecords(list)
    } catch (e) {
      if (!silent && id === requestRef.current) setError(getErrorMessage(e, 'Could not load attendance'))
    } finally {
      if (!silent && id === requestRef.current) setLoading(false)
    }
  }, [month])

  // A month seen before shows at once and refreshes quietly; a new month shows an empty (dimmed) layout, so nothing jumps
  useEffect(() => {
    const cached = cacheRef.current.get(month)
    setRecords(cached || [])
    load(!!cached)
  }, [load, month])

  return { records, setRecords, loading, error, load }
}

function AdvocateView() {
  const { addToast } = useApp()
  const today = formatDate(new Date())
  const markCardRef = useRef(null)

  const [month, setMonth] = useState(monthKeyOf(new Date()))
  const [date, setDate] = useState(today)
  const [associates, setAssociates] = useState(null)
  const [edits, setEdits] = useState({})
  const [openNotes, setOpenNotes] = useState({})
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')

  const { records, setRecords, loading, error, load } = useMonthRecords(month)
  const dirtyCount = Object.keys(edits).length
  const dirty = dirtyCount > 0
  const isFuture = date > today

  useEffect(() => {
    api.auth.associates()
      .then(rows => setAssociates(Array.isArray(rows) ? rows : []))
      .catch(e => { setAssociates([]); setLoadError(getErrorMessage(e, 'Could not load your associates')) })
  }, [])

  useEffect(() => onLiveRefresh(() => { if (!dirty) load(true) }), [load, dirty])

  useEffect(() => {
    if (!dirty) return undefined
    const warn = e => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const index = useMemo(() => indexByAssociate(records), [records])
  const team = associates || []
  const monthSummary = useMemo(() => summarize(records), [records])
  const days = useMemo(() => daysOfMonth(month), [month])

  function rowFor(associateId) {
    const saved = index.get(associateId)?.get(date)
    const edit = edits[associateId]
    return {
      status: edit && 'status' in edit ? edit.status : saved?.status || '',
      note: edit && 'note' in edit ? edit.note : saved?.note || '',
    }
  }

  const markedCount = team.filter(a => rowFor(a.id).status).length
  const unmarkedCount = team.length - markedCount
  const visibleTeam = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? team.filter(a => a.name.toLowerCase().includes(q)) : team
  }, [team, query])

  async function confirmDiscard() {
    if (!dirty) return true
    return confirmDialog({
      title: 'Discard changes?',
      message: `You have ${dirtyCount} unsaved ${dirtyCount === 1 ? 'change' : 'changes'}. Discard them?`,
      confirmLabel: 'Discard',
      danger: true,
    })
  }

  function resetDay() {
    setEdits({})
    setOpenNotes({})
  }

  async function changeMonth(next) {
    if (next === month || !(await confirmDiscard())) return
    resetDay()
    const nextDays = daysOfMonth(next)
    const current = monthKeyOf(new Date())
    setMonth(next)
    setDate(next === current ? today : next > current ? nextDays[0] : nextDays[nextDays.length - 1])
  }

  async function pickDate(value, { scroll = false } = {}) {
    if (!value) return
    if (value !== date) {
      if (!(await confirmDiscard())) return
      resetDay()
      setDate(value)
      setMonth(value.slice(0, 7))
    }
    if (scroll) markCardRef.current?.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  }

  function setStatus(associateId, status) {
    const current = rowFor(associateId).status
    setEdits(e => ({ ...e, [associateId]: { ...e[associateId], status: current === status ? '' : status } }))
  }

  function setNote(associateId, note) {
    setEdits(e => ({ ...e, [associateId]: { ...e[associateId], note } }))
  }

  function markRemainingPresent() {
    setEdits(e => {
      const next = { ...e }
      team.forEach(a => {
        if (!rowFor(a.id).status) next[a.id] = { ...next[a.id], status: 'PRESENT' }
      })
      return next
    })
  }

  function markRemainingLeave() {
    setEdits(e => {
      const next = { ...e }
      team.forEach(a => {
        if (!rowFor(a.id).status) next[a.id] = { ...next[a.id], status: 'LEAVE' }
      })
      return next
    })
  }

  async function save() {
    if (!dirty || saving) return
    setSaving(true)
    try {
      const entries = Object.keys(edits).map(key => {
        const associateId = Number(key)
        const row = rowFor(associateId)
        return { associateId, status: row.status, note: row.note }
      })
      const saved = await api.attendance.markDay({ date, entries })
      setRecords(list => [...list.filter(r => r.date !== date), ...saved])
      resetDay()
      addToast(`Attendance saved for ${formatDisplayDate(date)}`)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not save attendance'), 'error')
    } finally {
      setSaving(false)
    }
  }

  function exportCsv() {
    const blob = new Blob(['\uFEFF', buildCsv(month, team, index)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `attendance-${month}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <div className="page-header attendance-head">
        <div>
          <h1 className="page-title">Attendance</h1>
          <p className="page-subtitle">Mark who came in each day and see every associate’s month at a glance.</p>
        </div>
        <div className="attendance-header-tools">
          <MonthNav month={month} onChange={changeMonth} />
          <button type="button" className="btn-outline" disabled={team.length === 0 || loading} onClick={exportCsv}>
            <Icon name="download" /> Export CSV
          </button>
        </div>
      </div>

      {associates !== null && team.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state__icon"><Icon name="user" duotone /></div>
            <p className="empty-state__title">No associates yet</p>
            <p className="empty-state__desc">
              {loadError || 'Share your advocate code from Profile. Associates who register with it will appear here.'}
            </p>
          </div>
        </div>
      ) : (
        <>
          <SummaryCards summary={monthSummary} loading={loading} />

          <div className="card attendance-mark" ref={markCardRef}>
            <div className="attendance-day">
              <div className="attendance-day__nav">
                <button type="button" className="btn-outline attendance-iconbtn" aria-label="Previous day" onClick={() => pickDate(addDays(date, -1))}><Chevron dir="left" /></button>
                <div className="attendance-day__label">
                  <strong>{WEEKDAY_NAMES[weekdayOf(date)]}</strong>
                  <span>{formatDisplayDate(date)}{date === today ? ' · Today' : ''}</span>
                </div>
                <button type="button" className="btn-outline attendance-iconbtn" aria-label="Next day" onClick={() => pickDate(addDays(date, 1))}><Chevron dir="right" /></button>
              </div>
              <div className="attendance-day__pick">
                <input
                  type="date"
                  className="form-input attendance-day__input"
                  aria-label="Attendance date"
                  value={date}
                  onChange={e => pickDate(e.target.value)}
                />
                {date !== today && (
                  <button type="button" className="btn-outline" onClick={() => pickDate(today)}>Today</button>
                )}
              </div>
            </div>

            {isFuture && (
              <p className="attendance-hint">This day hasn’t come yet — only leave can be marked in advance.</p>
            )}

            <div className="attendance-mark__tools">
              {team.length > SEARCH_THRESHOLD && (
                <div className="attendance-search">
                  <Icon name="search" />
                  <input
                    type="search"
                    className="form-input"
                    placeholder="Search associate"
                    aria-label="Search associate"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                  />
                </div>
              )}
              {!isFuture && (
                <button type="button" className="btn-outline" disabled={saving || unmarkedCount === 0} onClick={markRemainingPresent}>
                  <Icon name="check" /> Mark remaining present
                </button>
              )}
              {isFuture && (
                <button type="button" className="btn-outline" disabled={saving || unmarkedCount === 0} onClick={markRemainingLeave}>
                  Mark remaining on leave
                </button>
              )}
              <div className="attendance-progress">
                <span className="attendance-progress__text">
                  {markedCount} of {team.length} marked
                </span>
                <progress className="attendance-meter attendance-meter--wide" max={team.length || 1} value={markedCount} aria-label="Marked today" />
              </div>
            </div>

            {associates === null ? (
              <p className="profile-note">Loading…</p>
            ) : visibleTeam.length === 0 ? (
              <p className="profile-note">No associate matches “{query}”.</p>
            ) : (
              <ul className="attendance-rows">
                {visibleTeam.map(a => {
                  const row = rowFor(a.id)
                  const info = statusInfo(row.status)
                  const noteOpen = !!row.note || !!openNotes[a.id]
                  return (
                    <li key={a.id} className={`attendance-row${info ? ` attendance-row--${info.tone}` : ''}${edits[a.id] ? ' is-edited' : ''}`}>
                      <div className="attendance-row__who">
                        <span className="attendance-avatar" aria-hidden="true">{initials(a.name)}</span>
                        <p className="attendance-row__name">{a.name}</p>
                      </div>
                      <div className="attendance-status" role="group" aria-label={`Attendance of ${a.name}`}>
                        {ATTENDANCE_STATUSES.map(s => (
                          <button
                            key={s.key}
                            type="button"
                            disabled={isFuture && s.key !== 'LEAVE'}
                            className={`attendance-status__btn attendance-status__btn--${s.tone}${row.status === s.key ? ' is-active' : ''}`}
                            aria-pressed={row.status === s.key}
                            onClick={() => setStatus(a.id, s.key)}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                      <div className="attendance-row__note">
                        {noteOpen ? (
                          <input
                            className="form-input"
                            type="text"
                            maxLength={255}
                            placeholder="Note (optional)"
                            aria-label={`Note for ${a.name}`}
                            value={row.note}
                            onChange={e => setNote(a.id, e.target.value)}
                          />
                        ) : (
                          <button type="button" className="attendance-link" onClick={() => setOpenNotes(o => ({ ...o, [a.id]: true }))}>
                            + Add note
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}

            <div className="form-actions">
              <button type="button" className="btn-outline" disabled={!dirty || saving} onClick={resetDay}>
                Reset
              </button>
              <button type="button" className="btn-gold" disabled={!dirty || saving} onClick={save}>
                {saving ? 'Saving…' : 'Save attendance'}
              </button>
            </div>
          </div>

          <section className="attendance-section">
            <h3 className="section-title attendance-section-title">{monthLabel(month)} summary</h3>
            <div className={`card attendance-summary${loading ? ' is-loading' : ''}`}>
            {error ? (
              <RetryNotice error={error} onRetry={() => load()} />
            ) : (
              <table className="attendance-table">
                <thead>
                  <tr>
                    <th>Associate</th>
                    <th className="is-num">Present</th>
                    <th className="is-num">Half day</th>
                    <th className="is-num">Leave</th>
                    <th className="is-num">Absent</th>
                    <th><span className="attendance-th-long">Attendance</span><span className="attendance-th-short">Rate</span></th>
                  </tr>
                </thead>
                <tbody>
                  {team.map(a => {
                    const s = summarize([...(index.get(a.id)?.values() || [])])
                    return (
                      <tr key={a.id}>
                        <th scope="row">{a.name}</th>
                        <td className="is-num">{s.present}</td>
                        <td className="is-num">{s.halfDay}</td>
                        <td className="is-num">{s.leave}</td>
                        <td className={`is-num${s.absent ? ' is-bad' : ''}`}>{s.absent}</td>
                        <td><Meter percent={s.percent} /></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
            </div>
          </section>

          {!error && (
            <div className={`card attendance-register${loading ? ' is-loading' : ''}`}>
              <div className="attendance-register__head">
                <div>
                  <h3 className="section-title">Register</h3>
                  <p className="profile-note attendance-note">Tap a day to mark or change it.</p>
                </div>
                <Legend />
              </div>
              <div className="attendance-register__scroll">
                <table className="attendance-grid">
                  <thead>
                    <tr>
                      <th className="attendance-grid__name">Associate</th>
                      {days.map(d => {
                        const wd = weekdayOf(d)
                        return (
                          <th key={d} className={`attendance-grid__day${wd === 0 ? ' is-off' : ''}${d === today ? ' is-today' : ''}${d === date ? ' is-selected' : ''}`}>
                            <span>{Number(d.slice(8))}</span>
                            <small>{WEEKDAY_LETTERS[wd]}</small>
                          </th>
                        )
                      })}
                      <th className="attendance-grid__total">Days</th>
                    </tr>
                  </thead>
                  <tbody>
                    {team.map(a => {
                      const s = summarize([...(index.get(a.id)?.values() || [])])
                      return (
                        <tr key={a.id}>
                          <th scope="row" className="attendance-grid__name">{a.name}</th>
                          {days.map(d => {
                            const rec = index.get(a.id)?.get(d)
                            const info = statusInfo(rec?.status)
                            return (
                              <td key={d} className={`attendance-grid__cell${weekdayOf(d) === 0 ? ' is-off' : ''}${d === today ? ' is-today' : ''}${d === date ? ' is-selected' : ''}${d > today ? ' is-future' : ''}`}>
                                <button
                                  type="button"
                                  title={`${a.name} · ${formatDisplayDate(d)}${info ? ` · ${info.label}` : ''}${rec?.note ? ` · ${rec.note}` : ''}`}
                                  aria-label={`${a.name}, ${formatDisplayDate(d)}, ${info ? info.label : 'not marked'}`}
                                  className={`attendance-code${info ? ` attendance-code--${info.tone}` : ''}`}
                                  onClick={() => pickDate(d, { scroll: true })}
                                >
                                  {info ? info.short : '·'}
                                </button>
                              </td>
                            )
                          })}
                          <td className="attendance-grid__total">{s.present + s.halfDay * 0.5}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function AssociateView() {
  const today = formatDate(new Date())
  const [month, setMonth] = useState(monthKeyOf(new Date()))
  const { records, loading, error, load } = useMonthRecords(month)

  useEffect(() => onLiveRefresh(() => load(true)), [load])

  const summary = useMemo(() => summarize(records), [records])
  const byDate = useMemo(() => new Map(records.map(r => [r.date, r])), [records])
  const days = useMemo(() => daysOfMonth(month), [month])
  const withNotes = useMemo(() => [...records].filter(r => r.note).sort((a, b) => b.date.localeCompare(a.date)), [records])
  const isCurrentMonth = month === monthKeyOf(new Date())
  const todayRecord = byDate.get(today)

  return (
    <div>
      <div className="page-header attendance-head">
        <div>
          <h1 className="page-title">Attendance</h1>
          <p className="page-subtitle">Your attendance as marked by the advocate.</p>
        </div>
        <MonthNav month={month} onChange={setMonth} />
      </div>

      {isCurrentMonth && !error && (
        <div className={`card attendance-today${loading ? ' is-loading' : ''}${todayRecord ? ` attendance-today--${statusInfo(todayRecord.status)?.tone}` : ''}`}>
          <div>
            <p className="attendance-today__label">Today · {formatDisplayDate(today)}</p>
            <p className="attendance-today__status">{todayRecord ? statusInfo(todayRecord.status)?.label : 'Not marked yet'}</p>
            {todayRecord?.note && <p className="profile-note">{todayRecord.note}</p>}
          </div>
          <Meter percent={summary.percent} />
        </div>
      )}

      <SummaryCards summary={summary} loading={loading} />

      <div className={`card attendance-calendar-card${loading ? ' is-loading' : ''}`}>
        <div className="attendance-register__head">
          <h3 className="section-title">{monthLabel(month)}</h3>
          <Legend />
        </div>
        {error ? (
          <RetryNotice error={error} onRetry={() => load()} />
        ) : (
          <ol className="attendance-calendar">
            {WEEKDAY_LETTERS.map((l, i) => <li key={`h${i}`} className="attendance-calendar__head">{l}</li>)}
            {Array.from({ length: leadingBlanks(month) }, (_, i) => (
              <li key={`b${i}`} className="attendance-calendar__blank" aria-hidden="true" />
            ))}
            {days.map(d => {
              const rec = byDate.get(d)
              const info = statusInfo(rec?.status)
              return (
                <li
                  key={d}
                  className={`attendance-calendar__day${info ? ` attendance-calendar__day--${info.tone}` : ''}${d === today ? ' is-today' : ''}${weekdayOf(d) === 0 ? ' is-off' : ''}`}
                  title={`${formatDisplayDate(d)}${info ? ` · ${info.label}` : ''}${rec?.note ? ` · ${rec.note}` : ''}`}
                >
                  <span className="attendance-calendar__num">{Number(d.slice(8))}</span>
                  {info && <span className="attendance-calendar__code">{info.short}</span>}
                </li>
              )
            })}
          </ol>
        )}
      </div>

      {!error && withNotes.length > 0 && (
        <section className="attendance-section">
          <h3 className="section-title attendance-section-title">Notes from the advocate</h3>
          <div className="card txn-table-wrap">
          <table className="fee-summary__table txn-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Status</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {withNotes.map(r => (
                <tr key={r.id}>
                  <td>{formatDisplayDate(r.date)}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </section>
      )}
    </div>
  )
}

export default function Attendance() {
  const { isAssociate } = useApp()
  return isAssociate ? <AssociateView /> : <AdvocateView />
}
