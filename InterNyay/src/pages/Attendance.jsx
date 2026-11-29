import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import Icon from '../components/common/Icon'
import { getErrorMessage } from '../utils/errorMessages'
import { onLiveRefresh } from '../utils/liveRefresh'
import { confirmDialog } from '../utils/confirmDialog'
import { formatDate, formatDisplayDate } from '../utils/dateUtils'
import {
  ATTENDANCE_STATUSES, daysOfMonth, indexByAssociate, monthKeyOf, monthLabel, shiftMonth, statusInfo, summarize, weekdayOf,
} from '../utils/attendance'

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function MonthNav({ month, onChange }) {
  const currentMonth = monthKeyOf(new Date())
  return (
    <div className="attendance-month">
      <button type="button" className="btn-outline btn-outline--sm" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>
        ‹
      </button>
      <span className="attendance-month__label">{monthLabel(month)}</span>
      <button
        type="button"
        className="btn-outline btn-outline--sm"
        aria-label="Next month"
        disabled={month >= currentMonth}
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        ›
      </button>
    </div>
  )
}

function StatusBadge({ status }) {
  const info = statusInfo(status)
  if (!info) return <span className="attendance-badge attendance-badge--none">Not marked</span>
  return <span className={`attendance-badge attendance-badge--${info.tone}`}>{info.label}</span>
}

function SummaryCards({ summary }) {
  return (
    <div className="txn-summary-row attendance-stats">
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

function AdvocateView() {
  const { addToast } = useApp()
  const today = formatDate(new Date())
  const markCardRef = useRef(null)
  const requestRef = useRef(0)

  const [month, setMonth] = useState(monthKeyOf(new Date()))
  const [date, setDate] = useState(today)
  const [associates, setAssociates] = useState(null)
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [edits, setEdits] = useState({})
  const [saving, setSaving] = useState(false)

  const dirty = Object.keys(edits).length > 0

  useEffect(() => {
    api.auth.associates()
      .then(rows => setAssociates(Array.isArray(rows) ? rows : []))
      .catch(e => { setAssociates([]); setError(getErrorMessage(e, 'Could not load your associates')) })
  }, [])

  const loadMonth = useCallback(async (silent = false) => {
    const id = ++requestRef.current
    if (!silent) { setLoading(true); setError('') }
    try {
      const rows = await api.attendance.month(month)
      if (id === requestRef.current) setRecords(Array.isArray(rows) ? rows : [])
    } catch (e) {
      if (!silent && id === requestRef.current) setError(getErrorMessage(e, 'Could not load attendance'))
    } finally {
      if (!silent && id === requestRef.current) setLoading(false)
    }
  }, [month])

  useEffect(() => { loadMonth() }, [loadMonth])
  useEffect(() => onLiveRefresh(() => { if (!dirty) loadMonth(true) }), [loadMonth, dirty])

  const index = useMemo(() => indexByAssociate(records), [records])
  const team = associates || []
  const monthSummary = useMemo(() => summarize(records), [records])
  const days = useMemo(() => daysOfMonth(month), [month])

  async function confirmDiscard() {
    if (!dirty) return true
    return confirmDialog({
      title: 'Discard changes?',
      message: 'You have attendance marks that are not saved yet. Discard them?',
      confirmLabel: 'Discard',
      danger: true,
    })
  }

  async function changeMonth(next) {
    if (!(await confirmDiscard())) return
    setEdits({})
    setMonth(next)
    const nextDays = daysOfMonth(next)
    setDate(next === monthKeyOf(new Date()) ? today : nextDays[nextDays.length - 1])
  }

  async function pickDate(value) {
    if (!value || value > today) return
    if (value !== date) {
      if (!(await confirmDiscard())) return
      setEdits({})
      setDate(value)
      setMonth(value.slice(0, 7))
    }
    markCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function rowFor(associateId) {
    const saved = index.get(associateId)?.get(date)
    const edit = edits[associateId]
    return {
      status: edit && 'status' in edit ? edit.status : saved?.status || '',
      note: edit && 'note' in edit ? edit.note : saved?.note || '',
    }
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
      setEdits({})
      addToast('Attendance saved')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not save attendance'), 'error')
    } finally {
      setSaving(false)
    }
  }

  const unmarkedCount = team.filter(a => !rowFor(a.id).status).length

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Attendance</h1>
          <p className="page-subtitle">Mark who came in each day and see every associate’s month at a glance.</p>
        </div>
        <MonthNav month={month} onChange={changeMonth} />
      </div>

      {associates !== null && team.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state__icon"><Icon name="user" duotone /></div>
            <p className="empty-state__title">No associates yet</p>
            <p className="empty-state__desc">Share your advocate code from Profile. Associates who register with it will appear here.</p>
          </div>
        </div>
      ) : (
        <>
          <SummaryCards summary={monthSummary} />

          <div className="card attendance-mark" ref={markCardRef}>
            <div className="attendance-mark__head">
              <div>
                <h3 className="section-title">Mark attendance</h3>
                <p className="profile-note">
                  {formatDisplayDate(date)} · {WEEKDAY_NAMES[weekdayOf(date)]}
                </p>
              </div>
              <div className="attendance-mark__tools">
                <input
                  type="date"
                  className="form-input attendance-mark__date"
                  aria-label="Attendance date"
                  value={date}
                  max={today}
                  onChange={e => pickDate(e.target.value)}
                />
                <button type="button" className="btn-outline btn-outline--sm" disabled={saving || unmarkedCount === 0} onClick={markRemainingPresent}>
                  <Icon name="check" /> Mark remaining present
                </button>
              </div>
            </div>

            {associates === null ? (
              <p className="profile-note">Loading…</p>
            ) : (
              <ul className="attendance-rows">
                {team.map(a => {
                  const row = rowFor(a.id)
                  return (
                    <li key={a.id} className="attendance-row">
                      <p className="attendance-row__name">{a.name}</p>
                      <div className="attendance-status" role="group" aria-label={`Attendance of ${a.name}`}>
                        {ATTENDANCE_STATUSES.map(s => (
                          <button
                            key={s.key}
                            type="button"
                            className={`attendance-status__btn attendance-status__btn--${s.tone}${row.status === s.key ? ' is-active' : ''}`}
                            aria-pressed={row.status === s.key}
                            onClick={() => setStatus(a.id, s.key)}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                      <input
                        className="form-input attendance-row__note"
                        type="text"
                        maxLength={255}
                        placeholder="Note (optional)"
                        aria-label={`Note for ${a.name}`}
                        value={row.note}
                        onChange={e => setNote(a.id, e.target.value)}
                      />
                    </li>
                  )
                })}
              </ul>
            )}

            <div className="form-actions">
              <button type="button" className="btn-outline" disabled={!dirty || saving} onClick={() => setEdits({})}>
                Reset
              </button>
              <button type="button" className="btn-gold" disabled={!dirty || saving} onClick={save}>
                {saving ? 'Saving…' : 'Save attendance'}
              </button>
            </div>
          </div>

          <div className="card txn-table-wrap attendance-summary">
            <h3 className="section-title">{monthLabel(month)} summary</h3>
            {loading ? (
              <p className="profile-note">Loading…</p>
            ) : error ? (
              <p className="account-modal__error">{error}</p>
            ) : (
              <table className="fee-summary__table txn-table">
                <thead>
                  <tr>
                    <th>Associate</th>
                    <th>Present</th>
                    <th>Half day</th>
                    <th>Leave</th>
                    <th>Absent</th>
                    <th>Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {team.map(a => {
                    const s = summarize([...(index.get(a.id)?.values() || [])])
                    return (
                      <tr key={a.id}>
                        <td>{a.name}</td>
                        <td>{s.present}</td>
                        <td>{s.halfDay}</td>
                        <td>{s.leave}</td>
                        <td>{s.absent}</td>
                        <td>{s.percent === null ? '—' : `${s.percent}%`}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>

          {!loading && !error && (
            <div className="card attendance-register">
              <h3 className="section-title">Register</h3>
              <p className="profile-note">Tap a day to mark or change it. P present, H half day, L leave, A absent.</p>
              <div className="attendance-register__scroll">
                <table className="attendance-grid">
                  <thead>
                    <tr>
                      <th className="attendance-grid__name">Associate</th>
                      {days.map(d => {
                        const wd = weekdayOf(d)
                        return (
                          <th key={d} className={`attendance-grid__day${wd === 0 ? ' is-off' : ''}${d === date ? ' is-selected' : ''}`}>
                            <span>{Number(d.slice(8))}</span>
                            <small>{WEEKDAY_LETTERS[wd]}</small>
                          </th>
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {team.map(a => (
                      <tr key={a.id}>
                        <th scope="row" className="attendance-grid__name">{a.name}</th>
                        {days.map(d => {
                          const rec = index.get(a.id)?.get(d)
                          const info = statusInfo(rec?.status)
                          const future = d > today
                          return (
                            <td key={d} className={`attendance-grid__cell${weekdayOf(d) === 0 ? ' is-off' : ''}${d === date ? ' is-selected' : ''}`}>
                              <button
                                type="button"
                                disabled={future}
                                title={`${a.name} · ${formatDisplayDate(d)}${info ? ` · ${info.label}` : ''}${rec?.note ? ` · ${rec.note}` : ''}`}
                                className={`attendance-code${info ? ` attendance-code--${info.tone}` : ''}`}
                                onClick={() => pickDate(d)}
                              >
                                {info ? info.short : '·'}
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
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
  const [month, setMonth] = useState(monthKeyOf(new Date()))
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestRef = useRef(0)

  const load = useCallback(async (silent = false) => {
    const id = ++requestRef.current
    if (!silent) { setLoading(true); setError('') }
    try {
      const rows = await api.attendance.month(month)
      if (id === requestRef.current) setRecords(Array.isArray(rows) ? rows : [])
    } catch (e) {
      if (!silent && id === requestRef.current) setError(getErrorMessage(e, 'Could not load attendance'))
    } finally {
      if (!silent && id === requestRef.current) setLoading(false)
    }
  }, [month])

  useEffect(() => { load() }, [load])
  useEffect(() => onLiveRefresh(() => load(true)), [load])

  const summary = useMemo(() => summarize(records), [records])
  const newestFirst = useMemo(() => [...records].sort((a, b) => b.date.localeCompare(a.date)), [records])

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Attendance</h1>
          <p className="page-subtitle">Your attendance as marked by the advocate.</p>
        </div>
        <MonthNav month={month} onChange={setMonth} />
      </div>

      <SummaryCards summary={summary} />

      <div className="card txn-table-wrap">
        {loading ? (
          <p className="profile-note">Loading…</p>
        ) : error ? (
          <p className="account-modal__error">{error}</p>
        ) : newestFirst.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon"><Icon name="calendar" duotone /></div>
            <p className="empty-state__title">Nothing marked for {monthLabel(month)}</p>
            <p className="empty-state__desc">Your attendance shows up here once the advocate marks it.</p>
          </div>
        ) : (
          <table className="fee-summary__table txn-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Day</th>
                <th>Status</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {newestFirst.map(r => (
                <tr key={r.id}>
                  <td>{formatDisplayDate(r.date)}</td>
                  <td>{WEEKDAY_NAMES[weekdayOf(r.date)]}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{r.note || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default function Attendance() {
  const { isAssociate } = useApp()
  return isAssociate ? <AssociateView /> : <AdvocateView />
}
