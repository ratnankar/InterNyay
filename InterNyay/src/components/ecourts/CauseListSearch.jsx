import { useEffect, useRef, useState } from 'react'
import useSessionState from '../../hooks/useSessionState'
import api from '../../services/api'
import Dropdown from '../common/Dropdown'
import SearchInput from '../common/SearchInput'
import Icon from '../common/Icon'
import { getErrorMessage } from '../../utils/errorMessages'
import { formatDate } from '../../utils/dateUtils'
import CaptchaBox from './CaptchaBox'
import { isFresh, restartIfExpired } from './freshness'

const KIND_LABEL = { civ: 'Civil', cri: 'Criminal' }
const EMPTY = { district: '', complex: '', court: '' }
const CRIMINAL_COURT = /magistrate|sessions|\bmm\b|\bacmm\b|jmfc|pocso|ndps|special judge|cbi|\bpc act\b/i

export default function CauseListSearch({ onViewCase }) {
  const [districts, setDistricts] = useState([])
  const [complexes, setComplexes] = useState([])
  const [courts, setCourts] = useState([])
  const [pick, setPick] = useSessionState('ecs.cause.pick', EMPTY)
  const [date, setDate] = useSessionState('ecs.cause.date', formatDate(new Date()))
  const [kind, setKind] = useSessionState('ecs.cause.kind', 'auto')
  const [loadingDistricts, setLoadingDistricts] = useState(true)
  const [loadingComplexes, setLoadingComplexes] = useState(false)
  const [loadingCourts, setLoadingCourts] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [listFailed, setListFailed] = useState(false)
  const [captcha, setCaptcha] = useState(null)
  const [lists, setLists] = useSessionState('ecs.cause.lists', [])
  const [filter, setFilter] = useSessionState('ecs.cause.filter', '')
  const job = useRef({ id: 0, query: null, queue: [] })

  useEffect(() => {
    if (lists.some(l => !isFresh(l))) { setLists([]); setFilter('') }
  }, [])

  useEffect(() => {
    let alive = true
    api.causeSearch.districts()
      .then(rows => { if (alive) setDistricts(Array.isArray(rows) ? rows : []) })
      .catch(e => { if (alive) { setListFailed(true); setProblem(getErrorMessage(e, 'Could not load the districts')) } })
      .finally(() => { if (alive) setLoadingDistricts(false) })
    return () => { alive = false }
  }, [attempt])

  useEffect(() => {
    setComplexes([])
    if (!pick.district) { setLoadingComplexes(false); return undefined }
    let alive = true
    setLoadingComplexes(true)
    api.causeSearch.complexes(pick.district)
      .then(rows => {
        if (!alive) return
        const list = Array.isArray(rows) ? rows : []
        setListFailed(false)
        setComplexes(list)
        if (list.length === 0) setProblem('This district website lists no court complex right now')
      })
      .catch(e => { if (alive) { setListFailed(true); setProblem(getErrorMessage(e, 'Could not reach the court website')) } })
      .finally(() => { if (alive) setLoadingComplexes(false) })
    return () => { alive = false }
  }, [pick.district, attempt])

  useEffect(() => {
    if (complexes.length === 1 && !pick.complex) setPick(p => ({ ...p, complex: complexes[0].value }))
  }, [complexes, pick.complex])

  useEffect(() => {
    setCourts([])
    if (!pick.district || !pick.complex) { setLoadingCourts(false); return undefined }
    let alive = true
    setLoadingCourts(true)
    api.causeSearch.courts(pick.district, pick.complex)
      .then(rows => {
        if (!alive) return
        const list = Array.isArray(rows) ? rows : []
        setListFailed(false)
        setCourts(list)
        if (list.length === 0) setProblem('No court is listed in this court complex')
      })
      .catch(e => { if (alive) { setListFailed(true); setProblem(getErrorMessage(e, 'Could not reach the court website')) } })
      .finally(() => { if (alive) setLoadingCourts(false) })
    return () => { alive = false }
  }, [pick.district, pick.complex, attempt])

  function reset() {
    job.current = { id: job.current.id + 1, query: null, queue: [] }
    setBusy(false)
    setCaptcha(null)
    setLists([])
    setProblem('')
    setFilter('')
  }

  const choose = change => { reset(); setPick(p => ({ ...p, ...change })) }

  async function run(call) {
    const id = job.current.id
    setBusy(true)
    setProblem('')
    try {
      let answer = await restartIfExpired(await call(), () => api.causeSearch.search(job.current.query))
      while (id === job.current.id) {
        if (answer.status === 'CAPTCHA') { setCaptcha(answer); break }
        setCaptcha(null)
        if (answer.status !== 'DONE') { setProblem(answer.message || 'This session expired, search again'); break }
        const done = { at: Date.now(), court: courtName, kind: job.current.query.kind, auto: job.current.auto, message: answer.message, sections: answer.sections || [] }
        setLists(all => [...all, done])
        if (job.current.auto && done.sections.some(sec => sec.rows.length > 0)) job.current.queue = []
        const next = job.current.queue.shift()
        if (!next) break
        job.current.query = { ...job.current.query, kind: next }
        answer = await api.causeSearch.search(job.current.query)
      }
    } catch (e) {
      if (id === job.current.id) { setCaptcha(null); setProblem(getErrorMessage(e, 'Could not read the cause list')) }
    } finally {
      if (id === job.current.id) setBusy(false)
    }
  }

  function search(e) {
    e.preventDefault()
    if (busy) return
    if (!pick.district || !pick.complex || !pick.court || !date) { setProblem('Choose the district, court complex, court and date'); return }
    reset()
    const likely = CRIMINAL_COURT.test(courtName || '') ? ['cri', 'civ'] : ['civ', 'cri']
    const [first, ...queue] = kind === 'civ' || kind === 'cri' ? [kind] : kind === 'auto' ? likely : ['civ', 'cri']
    job.current.auto = kind === 'auto'
    job.current.query = { ...pick, date, kind: first }
    job.current.queue = queue
    run(() => api.causeSearch.search(job.current.query))
  }

  const retry = () => { setProblem(''); setListFailed(false); setAttempt(a => a + 1) }

  const q = filter.trim().toLowerCase()
  const matching = rows => (q ? rows.filter(r => r.cells.join(' ').toLowerCase().includes(q)) : rows)
  const courtName = courts.find(c => c.value === pick.court)?.text

  return (
    <>
      <form className="card ecs-card ecs-filters" onSubmit={search}>
        <div className="ecs-grid ecs-grid--filters">
          <label className="ecs-field"><span className="form-label">District</span>
            <Dropdown className="form-input" value={pick.district} onChange={e => choose({ district: e.target.value, complex: '', court: '' })}>
              <option value="">{loadingDistricts ? 'Loading…' : 'Select district'}</option>
              {districts.map(d => <option key={d.district} value={d.district}>{`${d.district} (${d.court}${d.district === 'New Delhi' ? ', Rouse Avenue' : ''})`}</option>)}
            </Dropdown>
          </label>
          <label className="ecs-field"><span className="form-label">Court complex</span>
            <Dropdown className="form-input" value={pick.complex} disabled={!pick.district} onChange={e => choose({ complex: e.target.value, court: '' })}>
              <option value="">{loadingComplexes ? 'Loading…' : 'Select court complex'}</option>
              {complexes.map(c => <option key={c.value} value={c.value}>{c.text}</option>)}
            </Dropdown>
          </label>
          <label className="ecs-field ecs-field--court"><span className="form-label">Court / Judge</span>
            <Dropdown className="form-input" value={pick.court} disabled={!pick.complex} onChange={e => choose({ court: e.target.value })}>
              <option value="">{loadingCourts ? 'Loading…' : 'Select judge'}</option>
              {courts.map(c => <option key={c.value} value={c.value}>{c.text}</option>)}
            </Dropdown>
          </label>
          <label className="ecs-field"><span className="form-label">Date</span>
            <input type="date" className="form-input" value={date} onChange={e => { reset(); setDate(e.target.value) }} />
          </label>
          <label className="ecs-field"><span className="form-label">List</span>
            <Dropdown className="form-input" searchable={false} value={kind} onChange={e => { reset(); setKind(e.target.value) }}>
              <option value="auto">Auto detect</option>
              <option value="civ">Civil</option>
              <option value="cri">Criminal</option>
            </Dropdown>
          </label>
        </div>
        <div className="ecs-actions">
          {problem
            ? <p className="ecs-note ecs-note--error" role="alert">{problem}</p>
            : <p className="ecs-note">{busy ? 'Reading the court website, this can take a few seconds…' : 'Pick a court and a date, then show its cause list'}</p>}
          <div className="ecs-actions__buttons">
            {listFailed && <button type="button" className="btn-outline" onClick={retry}>Try again</button>}
            <button type="submit" className="btn-gold" disabled={busy}>{busy ? 'Fetching…' : 'Show cause list'}</button>
          </div>
        </div>
      </form>

      {captcha && (
        <div className="card ecs-card">
          <h2 className="ecs-title">Type the CAPTCHA</h2>
          <p className="ecs-muted">The court website needs it for the {KIND_LABEL[job.current.query.kind].toLowerCase()} list</p>
          <CaptchaBox image={captcha.captchaImage} note={captcha.message} busy={busy}
            onSubmit={text => run(() => api.causeSearch.answer(captcha.sessionId, text))}
            onRefresh={() => run(() => api.causeSearch.refresh(captcha.sessionId))}
            onCancel={reset} />
        </div>
      )}

      {lists.some(l => l.sections.length > 0) && (
        <div className="ecs-toolbar">
          <div className="ecs-toolbar__court">
            <Icon name="court" />
            <span>{courtName || lists[0]?.court}</span>
          </div>
          <SearchInput wrapperClassName="ecs-toolbar__search" aria-label="Search this cause list" placeholder="Search by case number, party or advocate" value={filter} onChange={setFilter} />
        </div>
      )}

      {!busy && !captcha && lists.length > 0 && lists.every(l => l.auto && l.sections.every(s => s.rows.length === 0)) && (
        <div className="card ecs-card"><p className="ecs-empty">No cases are listed for this court on this date</p></div>
      )}

      {lists.map(list => {
        const total = list.sections.reduce((n, s) => n + s.rows.length, 0)
        if (list.auto && total === 0) return null
        return (
          <div key={list.kind} className="card ecs-card">
            <div className="ecs-head">
              <h2 className="ecs-title">{KIND_LABEL[list.kind]} list</h2>
              <span className="ecs-count">{total} {total === 1 ? 'case' : 'cases'}</span>
            </div>
            {list.message && <p className="ecs-empty">{list.message}</p>}
            {total > 0 && q && list.sections.every(s => matching(s.rows).length === 0) && <p className="ecs-empty">No match in this list</p>}
            {list.sections.map((s, i) => {
              const rows = matching(s.rows)
              if (rows.length === 0) return null
              const hasCnr = rows.some(r => r.cnr)
              return (
                <div key={i} className="ecs-section">
                  {s.title && <h3 className="ecs-sub">{s.title}</h3>}
                  <div className="admin__table-wrap ecs-table-wrap">
                    <table className="admin__table ecs-table">
                      <thead><tr>{s.headers.map((h, n) => <th key={n}>{h}</th>)}{hasCnr && <th className="ecs-table__end">Case</th>}</tr></thead>
                      <tbody>
                        {rows.map((r, n) => (
                          <tr key={n}>
                            {r.cells.map((c, m) => <td key={m}>{c || '—'}</td>)}
                            {hasCnr && (
                              <td className="ecs-table__end">{r.cnr && <button type="button" className="btn-outline btn-outline--sm" onClick={() => onViewCase(r.cnr)}>View</button>}</td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </>
  )
}
