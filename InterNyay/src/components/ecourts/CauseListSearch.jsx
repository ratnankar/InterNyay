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
import { useApp } from '../../context/AppContext'
import { savedList, saveList, savedResult, saveResult, dropResult, recentSaved } from '../../utils/ecourtSaved'
import { Picks, SearchGuide } from './Shortcuts'
import { hearingPlaces } from '../../utils/hearingPlaces'
import { Fetching, FieldLabel, SavedNote } from './Fetching'
import StateSelect from '../common/StateSelect'
import { isNamedAfter } from '../../constants/courts'

const KIND_LABEL = { civ: 'Civil', cri: 'Criminal' }
const KINDS = ['civ', 'cri']
const WAIT_FOR = 45 * 1000
function inTime(request) {
  let timer
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('The court website is taking too long to answer. Press Try again.')), WAIT_FOR)
  })
  return Promise.race([request, late]).finally(() => clearTimeout(timer))
}
const listKey = (q, kind) => `list.${q.district}|${q.complex}|${q.court}|${q.date}|${kind}`
const FETCHED_KEY = 'internyay_causelist_fetched'
const hasFetched = () => { try { return localStorage.getItem(FETCHED_KEY) === '1' } catch { return false } }
const markFetched = () => { try { localStorage.setItem(FETCHED_KEY, '1') } catch {} }
const EMPTY = { state: '', district: '', complex: '', court: '', complexName: '', courtName: '' }
const CRIMINAL_COURT = /magistrate|sessions|\bmm\b|\bacmm\b|jmfc|pocso|ndps|special judge|cbi|\bpc act\b/i

export default function CauseListSearch({ onViewCase }) {
  const { currentUser, cases } = useApp()
  const [districts, setDistricts] = useState(() => savedList('districts') || [])
  const [complexes, setComplexes] = useState([])
  const [courts, setCourts] = useState([])
  const [pick, setPick] = useSessionState('ecs.cause.pick', EMPTY)
  const [date, setDate] = useSessionState('ecs.cause.date', formatDate(new Date()))
  const [kind, setKind] = useSessionState('ecs.cause.kind', 'auto')
  const [loadingDistricts, setLoadingDistricts] = useState(true)
  const [loadingComplexes, setLoadingComplexes] = useState(false)
  const [loadingCourts, setLoadingCourts] = useState(false)
  const [pending, setPending] = useState(0)
  const busy = pending > 0
  const [problem, setProblem] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [listFailed, setListFailed] = useState(false)
  const [captchas, setCaptchas] = useState([])
  const captcha = captchas[0]
  const [lists, setLists] = useSessionState('ecs.cause.lists', [])
  const [filter, setFilter] = useSessionState('ecs.cause.filter', '')
  const job = useRef({ id: 0, query: null, abort: new AbortController() })

  useEffect(() => {
    if (lists.some(l => !isFresh(l))) { setLists([]); setFilter(''); return }
    lists.filter(l => l.more).forEach(l => loadRest(job.current.id, l.kind, l.sessionId))
  }, [])

  useEffect(() => {
    if (pick.district && pick.court) api.causeSearch.prepare(pick.district).catch(() => {})
  }, [pick.district, pick.court, date])

  useEffect(() => {
    let alive = true
    const before = savedList('districts')
    setLoadingDistricts(true)
    api.causeSearch.districts()
      .then(rows => {
        if (!alive) return
        const list = Array.isArray(rows) ? rows : []
        setDistricts(list)
        saveList('districts', list)
      })
      .catch(e => { if (alive && !before) { setListFailed(true); setProblem(getErrorMessage(e, 'Could not load the districts')) } })
      .finally(() => { if (alive) setLoadingDistricts(false) })
    return () => { alive = false }
  }, [attempt])

  useEffect(() => {
    setComplexes([])
    if (!pick.district) { setLoadingComplexes(false); return undefined }
    let alive = true
    const key = `ecs.complexes.${pick.district}`
    const before = savedList(key.slice(4))
    if (before) setComplexes(before)
    setLoadingComplexes(true)
    inTime(api.causeSearch.complexes(pick.district))
      .then(rows => {
        if (!alive) return
        const list = Array.isArray(rows) ? rows : []
        setListFailed(false)
        setComplexes(list)
        saveList(key.slice(4), list)
        if (list.length === 0) setProblem('This district website lists no court complex right now')
      })
      .catch(e => { if (alive && !before) { setListFailed(true); setProblem(getErrorMessage(e, e?.message || 'Could not reach the court website')) } })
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
    const key = `ecs.courts.${pick.district}.${pick.complex}`
    const before = savedList(key.slice(4))
    if (before) setCourts(before)
    setLoadingCourts(true)
    inTime(api.causeSearch.courts(pick.district, pick.complex))
      .then(rows => {
        if (!alive) return
        const list = Array.isArray(rows) ? rows : []
        setListFailed(false)
        setCourts(list)
        saveList(key.slice(4), list)
        if (list.length === 0) setProblem('No court is listed in this court complex')
      })
      .catch(e => { if (alive && !before) { setListFailed(true); setProblem(getErrorMessage(e, e?.message || 'Could not reach the court website')) } })
      .finally(() => { if (alive) setLoadingCourts(false) })
    return () => { alive = false }
  }, [pick.district, pick.complex, attempt])

  function follow(list, field, nameField) {
    const value = pick[field]
    if (!value || list.length === 0) return
    const hit = list.find(o => o.value === value) || list.find(o => o.text === pick[nameField])
    const next = hit ? { [field]: hit.value, [nameField]: hit.text } : { [field]: '', [nameField]: '' }
    if (next[field] !== value || next[nameField] !== pick[nameField]) setPick(p => ({ ...p, ...next }))
  }

  useEffect(() => { follow(complexes, 'complex', 'complexName') }, [complexes, pick.complex])
  useEffect(() => { follow(courts, 'court', 'courtName') }, [courts, pick.court])

  function stop() {
    job.current.abort.abort()
    job.current = { id: job.current.id + 1, query: null, abort: new AbortController() }
  }

  function reset() {
    stop()
    setPending(0)
    setCaptchas([])
    setLists([])
    setProblem('')
    setFilter('')
  }

  function cancel() {
    stop()
    setPending(0)
    setCaptchas([])
    setProblem('')
    lists.filter(l => l.more).forEach(l => loadRest(job.current.id, l.kind, l.sessionId))
  }

  function keep(key, sections, message, query, court) {
    if (!key) return
    if (sections.some(s => s.rows.length > 0)) saveResult(currentUser?.id, key, { sections, message, query, court })
    else dropResult(currentUser?.id, key)
  }

  async function loadRest(id, kindOf, sessionId) {
    const update = change => {
      if (id === job.current.id) setLists(all => all.map(l => (l.kind === kindOf ? { ...l, ...(typeof change === 'function' ? change(l) : change) } : l)))
    }
    const failed = l => ({ more: false, partial: !l.stale })
    try {
      const answer = await api.causeSearch.rest(sessionId, job.current.abort.signal)
      if (answer.status !== 'DONE') { update(failed); return }
      if (id !== job.current.id) return
      update(l => {
        keep(l.key, answer.sections, answer.message, l.query, l.court)
        return { sections: answer.sections, message: answer.message, more: false, stale: false, at: Date.now() }
      })
    } catch {
      update(failed)
    }
  }

  const choose = change => { reset(); setPick(p => ({ ...p, ...change })) }

  async function run(kindOf, call) {
    const { id, query, court, abort: { signal } } = job.current
    setPending(n => n + 1)
    try {
      const answer = await restartIfExpired(await call(signal), () => api.causeSearch.search({ ...query, kind: kindOf }, signal))
      if (id !== job.current.id) return
      const others = all => all.filter(c => c.kind !== kindOf)
      if (answer.status === 'CAPTCHA') {
        setCaptchas(all => (all.some(c => c.kind === kindOf)
          ? all.map(c => (c.kind === kindOf ? { ...answer, kind: kindOf } : c))
          : [...all, { ...answer, kind: kindOf }]))
        return
      }
      setCaptchas(others)
      if (answer.status !== 'DONE') { setProblem(answer.message || 'This session expired, search again'); return }
      markFetched()
      const before = job.current.saved[kindOf]
      let done = { at: Date.now(), court, query, kind: kindOf, key: listKey(query, kindOf), auto: job.current.auto, message: answer.message, sections: answer.sections || [], sessionId: answer.sessionId, more: !!answer.more }
      if (done.more && before) done = { ...before, sessionId: done.sessionId, more: true }
      else if (!done.more) keep(done.key, done.sections, done.message, query, court)
      setLists(all => [...others(all), done].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)))
      if (done.more) loadRest(id, kindOf, done.sessionId)
    } catch (e) {
      if (id === job.current.id) {
        setCaptchas(all => all.filter(c => c.kind !== kindOf))
        setProblem(getErrorMessage(e, `Could not read the ${KIND_LABEL[kindOf].toLowerCase()} list`))
      }
    } finally {
      if (id === job.current.id) setPending(n => n - 1)
    }
  }

  function search(e) {
    e.preventDefault()
    if (busy) return
    if (!pick.district || !pick.complex || !pick.court || !date) { setProblem('Choose the district, court complex, court and date'); return }
    start({ ...pick, date }, courtName, kind)
  }

  function start(query, court, wantedKind) {
    reset()
    const one = KINDS.includes(wantedKind)
    const wanted = one ? [wantedKind] : CRIMINAL_COURT.test(court || '') ? ['cri', 'civ'] : KINDS
    job.current.auto = !one
    job.current.query = query
    job.current.court = court
    job.current.saved = {}
    wanted.forEach(k => {
      const key = listKey(query, k)
      const hit = savedResult(currentUser?.id, key)
      if (hit) job.current.saved[k] = { ...hit, key, kind: k, court, query, auto: !one, stale: true, more: false, at: Date.now() }
    })
    setLists(KINDS.map(k => job.current.saved[k]).filter(Boolean))
    wanted.forEach(k => run(k, signal => api.causeSearch.search({ ...job.current.query, kind: k }, signal)))
  }

  function again({ query, court }) {
    const { date: on, ...where } = query
    setPick(where)
    setDate(on)
    start(query, court, kind)
  }

  const retry = () => { setProblem(''); setListFailed(false); setAttempt(a => a + 1) }

  const stateList = [...new Set(districts.map(d => d.state).filter(Boolean))]
  const state = districts.find(d => d.district === pick.district)?.state || pick.state || ''
  const stateDistricts = districts.filter(d => !state || d.state === state)
  const districtLabel = d => (isNamedAfter(d.court, d.district) ? d.district : `${d.district} (${d.court}${d.district === 'New Delhi' ? ', Rouse Avenue' : ''})`)

  const q = filter.trim().toLowerCase()
  const matching = rows => (q ? rows.filter(r => r.cells.join(' ').toLowerCase().includes(q)) : rows)
  const courtName = courts.find(c => c.value === pick.court)?.text || pick.courtName
  const found = lists.filter(l => l.sections.some(s => s.rows.length > 0)).map(l => KIND_LABEL[l.kind])
  const foundLabel = found.length ? `${found.join(' & ')} ${found.length > 1 ? 'lists' : 'list'}` : ''
  const answerCaptcha = call => { setProblem(''); run(captcha.kind, call) }

  const idle = !captcha && !busy && lists.length === 0
  const onDay = iso => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  const hearings = !idle ? [] : hearingPlaces(cases, districts, formatDate(new Date())).map(h => ({
    key: h.key, icon: 'calendar', title: `${onDay(h.date)} • ${h.name}`,
    note: h.note,
    onPick: () => { choose({ state: h.state, district: h.district, complex: '', court: '', complexName: '', courtName: '' }); setDate(h.date); window.scrollTo?.({ top: 0 }) },
  }))
  const opened = !idle ? [] : recentSaved(currentUser?.id, 'list.', 12)
    .filter((item, i, all) => all.findIndex(o => o.query.court === item.query.court && o.query.date === item.query.date) === i)
    .slice(0, 5)
    .map(item => ({
      key: `${item.query.district}|${item.query.court}|${item.query.date}`, icon: 'court', title: item.court || item.query.courtName || 'Cause list',
      note: `${item.query.district} • ${onDay(item.query.date)}`, onPick: () => { again(item); window.scrollTo?.({ top: 0 }) },
    }))

  return (
    <>
      <form className="card ecs-card ecs-filters" onSubmit={search}>
        <div className={`ecs-grid ecs-grid--filters${stateList.length > 1 ? ' ecs-grid--states' : ''}`}>
          {stateList.length > 1 && (
            <label className="ecs-field"><span className="form-label">State</span>
              <StateSelect value={state} states={stateList}
                onChange={next => choose({ state: next, district: '', complex: '', court: '', complexName: '', courtName: '' })} />
            </label>
          )}
          <label className="ecs-field"><FieldLabel text="District" busy={loadingDistricts} saved={districts.length > 0} />
            <Dropdown className="form-input" value={pick.district} onChange={e => choose({ district: e.target.value, complex: '', court: '' })}>
              <option value="">{loadingDistricts && !districts.length ? 'Loading…' : 'Select district'}</option>
              {stateDistricts.map(d => <option key={d.district} value={d.district}>{districtLabel(d)}</option>)}
            </Dropdown>
          </label>
          <label className="ecs-field"><FieldLabel text="Court complex" busy={loadingComplexes} saved={complexes.length > 0} />
            <Dropdown className="form-input" value={pick.complex} disabled={!pick.district} onChange={e => choose({ complex: e.target.value, court: '' })}>
              <option value="">{loadingComplexes && !complexes.length ? 'Loading…' : 'Select court complex'}</option>
              {pick.complex && !complexes.some(c => c.value === pick.complex) && <option value={pick.complex}>{pick.complexName || (loadingComplexes ? 'Loading…' : 'Select it again')}</option>}
              {complexes.map(c => <option key={c.value} value={c.value}>{c.text}</option>)}
            </Dropdown>
          </label>
          <label className="ecs-field ecs-field--court"><FieldLabel text="Court / Judge" busy={loadingCourts} saved={courts.length > 0} />
            <Dropdown className="form-input" value={pick.court} disabled={!pick.complex} onChange={e => choose({ court: e.target.value })}>
              <option value="">{loadingCourts && !courts.length ? 'Loading…' : 'Select judge'}</option>
              {pick.court && !courts.some(c => c.value === pick.court) && <option value={pick.court}>{pick.courtName || (loadingCourts ? 'Loading…' : 'Select it again')}</option>}
              {courts.map(c => <option key={c.value} value={c.value}>{c.text}</option>)}
            </Dropdown>
          </label>
          <label className="ecs-field"><span className="form-label">Date</span>
            <input type="date" className="form-input" value={date} onChange={e => { reset(); setDate(e.target.value) }} />
          </label>
          <label className="ecs-field"><span className="form-label">List</span>
            <Dropdown className="form-input" searchable={false} value={kind} onChange={e => { reset(); setKind(e.target.value) }}>
              <option value="auto">Auto detect</option>
              <option value="both">Civil &amp; Criminal</option>
              <option value="civ">Civil</option>
              <option value="cri">Criminal</option>
            </Dropdown>
          </label>
        </div>
        <div className="ecs-actions">
          {problem
            ? <p className="ecs-note ecs-note--error" role="alert">{problem}</p>
            : <p className="ecs-note">{busy || (loadingComplexes && !complexes.length) || (loadingCourts && !courts.length)
                ? !hasFetched() && <Fetching>Fetching from the court website, this can take up to a minute the first time…</Fetching>
                : 'Pick a court and a date, then show its cause list'}</p>}
          <div className="ecs-actions__buttons">
            {listFailed && <button type="button" className="btn-outline" onClick={retry}>Try again</button>}
            {(busy || captcha) && <button type="button" className="btn-outline" onClick={cancel}>Cancel</button>}
            <button type="submit" className="btn-gold" disabled={busy}>{busy ? <><Icon name="refresh" className="icon--spin" /> Fetching…</> : 'Show cause list'}</button>
          </div>
        </div>
      </form>

      {captcha && (
        <div className="card ecs-card">
          <h2 className="ecs-title">Type the CAPTCHA</h2>
          <p className="ecs-muted">The court website needs it for the {KIND_LABEL[captcha.kind].toLowerCase()} list</p>
          <CaptchaBox key={captcha.kind} image={captcha.captchaImage} note={captcha.message} busy={busy}
            onSubmit={text => answerCaptcha(signal => api.causeSearch.answer(captcha.sessionId, text, signal))}
            onRefresh={() => answerCaptcha(signal => api.causeSearch.refresh(captcha.sessionId, signal))}
            onCancel={cancel} />
        </div>
      )}

      {lists.some(l => l.sections.length > 0) && (
        <div className="ecs-toolbar">
          <div className="ecs-toolbar__court">
            <Icon name="court" />
            <span>{courtName || lists[0]?.court}</span>
            {!busy && !captcha && foundLabel && <span className="ecs-count">{foundLabel}</span>}
          </div>
          <SearchInput wrapperClassName="ecs-toolbar__search" aria-label="Search this cause list" placeholder="Search by case number, party or advocate" value={filter} onChange={setFilter} />
        </div>
      )}

      {idle && (
        <>
          <Picks title="Your upcoming hearings" items={hearings} />
          <Picks title="Recently opened cause lists" items={opened} />
          <SearchGuide mode="list" />
        </>
      )}

      {!busy && !captcha && lists.length > 0 && lists.every(l => l.auto && !l.more && l.sections.every(s => s.rows.length === 0)) && (
        <div className="card ecs-card"><p className="ecs-empty">No cases are listed for this court on this date</p></div>
      )}

      {lists.map(list => {
        const total = list.sections.reduce((n, s) => n + s.rows.length, 0)
        if (list.auto && total === 0 && !list.more) return null
        return (
          <div key={list.kind} className="card ecs-card">
            <div className="ecs-head">
              <h2 className="ecs-title">{KIND_LABEL[list.kind]} list</h2>
              <span className="ecs-count">{total} {total === 1 ? 'case' : 'cases'}</span>
              {list.more && !list.stale && <Fetching>Fetching more…</Fetching>}
            </div>
            <SavedNote item={list} working={busy || list.more} captcha={captchas.some(c => c.kind === list.kind)} />
            {list.message && <p className="ecs-empty">{list.message}</p>}
            {list.partial && <p className="ecs-note ecs-note--error" role="alert">Only part of this list could be loaded. Show the cause list again.</p>}
            {total > 0 && !list.more && q && list.sections.every(s => matching(s.rows).length === 0) && <p className="ecs-empty">No match in this list</p>}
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
