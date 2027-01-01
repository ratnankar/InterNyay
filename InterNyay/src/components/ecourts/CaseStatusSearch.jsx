import { useEffect, useRef, useState } from 'react'
import useSessionState from '../../hooks/useSessionState'
import api from '../../services/api'
import Dropdown from '../common/Dropdown'
import Icon from '../common/Icon'
import { getErrorMessage } from '../../utils/errorMessages'
import { formatDate } from '../../utils/dateUtils'
import useEcourtOptions from '../../hooks/useEcourtOptions'
import { DEFAULT_STATE, ECOURT_STATES } from '../../constants/ecourtStates'
import CaptchaBox from './CaptchaBox'
import CaseResults from './CaseResults'
import { isFresh, restartIfExpired } from './freshness'
import { useApp } from '../../context/AppContext'
import { savedResult, saveResult, dropResult, recentSaved } from '../../utils/ecourtSaved'
import { Picks, SearchGuide } from './Shortcuts'
import { Fetching, FieldLabel, SavedNote } from './Fetching'

const EMPTY_FIELDS = {
  name: '', number: '', year: '', caseType: '', policeStation: '', act: '', section: '', status: 'Pending',
  mode: '1', barState: '', barCode: '', barYear: '',
}
const NO_BOTH = ['act', 'caseType']
const WITH_STATUS = ['party', 'advocate', 'fir', 'act', 'caseType']

const Field = ({ label, list, children }) => (
  <label className="ecs-field"><FieldLabel text={label} busy={list?.fetching} saved={list?.rows.length > 0} />{children}</label>
)

function Choice({ label, value, onChange, list, placeholder, disabled }) {
  return (
    <Field label={label} list={list}>
      <Dropdown className="form-input" value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>
        <option value="">{list.loading ? 'Loading…' : placeholder}</option>
        {list.rows.map(o => <option key={o.value} value={o.value}>{o.text}</option>)}
      </Dropdown>
    </Field>
  )
}

export default function CaseStatusSearch({ mode, onViewCase }) {
  const [place, setPlace] = useSessionState('ecs.status.place', { state: DEFAULT_STATE, district: '', complex: '', establishment: '' })
  const [fields, setFields] = useSessionState('ecs.status.fields', { ...EMPTY_FIELDS, date: formatDate(new Date()) })
  const [actQuery, setActQuery] = useSessionState('ecs.status.actQuery', '')
  const [actSearch, setActSearch] = useSessionState('ecs.status.actSearch', '')
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [captcha, setCaptcha] = useState(null)
  const [result, setResult] = useSessionState('ecs.status.result', null)
  const latest = useRef(0)
  const restart = useRef(null)
  const savedAs = useRef('')
  const asked = useRef(null)
  const { currentUser } = useApp()

  const { state, district, complex, establishment } = place
  const [, establishmentCodes = '', establishmentFlag = ''] = complex.split('@')
  const needsEstablishment = establishmentFlag === 'Y' && establishmentCodes !== ''
  const ready = !!complex && (!needsEstablishment || !!establishment)
  const location = { state, district, complex, establishment }
  const active = mode !== 'cnr'

  const districts = useEcourtOptions(active ? { type: 'districts', state } : null, attempt)
  const complexes = useEcourtOptions(district ? { type: 'complexes', state, district } : null, attempt)
  const establishments = useEcourtOptions(needsEstablishment ? { type: 'establishments', state, district, complex } : null, attempt)
  const caseTypes = useEcourtOptions(ready && (mode === 'caseNumber' || mode === 'caseType') ? { type: 'caseTypes', ...location } : null, attempt)
  const stations = useEcourtOptions(ready && mode === 'fir' ? { type: 'policeStations', ...location } : null, attempt)
  const acts = useEcourtOptions(ready && mode === 'act' ? { type: 'acts', ...location, search: actSearch } : null, attempt)
  const listError = [districts, complexes, establishments, caseTypes, stations, acts].map(l => l.error).find(Boolean)

  function cancel() {
    latest.current++
    setBusy(false)
    setProblem('')
    setCaptcha(null)
  }

  function reset() {
    latest.current++
    setBusy(false)
    setProblem('')
    setCaptcha(null)
    setResult(null)
  }

  useEffect(() => {
    if (result && !isFresh(result)) setResult(null)
  }, [])

  useEffect(() => {
    if (mode === 'cnr') return
    setFields(f => ({ ...f, status: NO_BOTH.includes(mode) && f.status === 'Both' ? 'Pending' : f.status }))
    if (result && result.mode === mode && isFresh(result)) return
    reset()
  }, [mode])

  const move = change => {
    reset()
    setPlace(p => ({ ...p, ...change }))
    setFields(f => ({ ...f, caseType: '', policeStation: '', act: '' }))
  }

  const set = name => value => {
    reset()
    setFields(f => ({ ...f, [name]: value }))
  }

  async function run(call) {
    const id = ++latest.current
    setBusy(true)
    setProblem('')
    try {
      const answer = await restartIfExpired(await call(), restart.current)
      if (id !== latest.current) return
      if (answer.status === 'CAPTCHA') setCaptcha(answer)
      else {
        setCaptcha(null)
        if (answer.status === 'DONE') {
          setResult({ ...answer, mode, at: Date.now() })
          if (answer.sections.length > 0) saveResult(currentUser?.id, savedAs.current, { sections: answer.sections, ...asked.current })
          else dropResult(currentUser?.id, savedAs.current)
        }
        else setProblem(answer.message || 'This session expired, search again')
      }
    } catch (e) {
      if (id === latest.current) {
        setCaptcha(null)
        setProblem(getErrorMessage(e, 'Could not search eCourts'))
      }
    } finally {
      if (id === latest.current) setBusy(false)
    }
  }

  function submit(e) {
    e.preventDefault()
    if (busy) return
    if (!district || !ready) {
      setProblem('Choose the district and court complex')
      return
    }
    reset()
    const named = (list, value) => list.rows.find(o => o.value === value)?.text || ''
    start({ type: mode, ...location, fields }, [named(complexes, complex), named(districts, district)].filter(Boolean))
  }

  function start(query, labels) {
    asked.current = { query, labels }
    restart.current = () => api.caseSearch.search(query)
    const dated = query.type === 'advocate' && query.fields.mode === '3'
    savedAs.current = `case.${JSON.stringify({ ...query, fields: { ...query.fields, date: dated ? query.fields.date : '' } })}`
    const before = savedResult(currentUser?.id, savedAs.current)
    if (before) setResult({ ...before, mode: query.type, stale: true, at: Date.now() })
    run(restart.current)
  }

  function again({ query, labels }) {
    const { type, fields: values, ...where } = query
    reset()
    setPlace(where)
    setFields(values)
    start(query, labels)
  }

  const searched = ({ type, fields: f }) => {
    const parts = {
      party: [f.name, f.year],
      caseNumber: [`Case ${f.number}`, f.year],
      filingNumber: [`Filing ${f.number}`, f.year],
      advocate: [f.mode === '1' ? f.name : `${f.barState}/${f.barCode}/${f.barYear}`, f.mode === '3' ? f.date : ''],
      fir: [f.number ? `FIR ${f.number}` : 'FIR search', f.year],
      act: [f.section ? `Section ${f.section}` : 'Act search'],
      caseType: ['Case type search', f.year],
    }[type] || []
    return parts.filter(Boolean).join(' • ')
  }

  const idle = !captcha && !busy && !(result && result.mode === mode)
  const recent = idle && active
    ? recentSaved(currentUser?.id, 'case.', 40).filter(item => item.query.type === mode).slice(0, 5).map(item => ({
        key: JSON.stringify(item.query), icon: 'search', title: searched(item.query),
        note: (item.labels || []).join(' • '), onPick: () => { again(item); window.scrollTo?.({ top: 0 }) },
      }))
    : []

  const input = (name, label, props = {}) => (
    <Field label={label}>
      <input className="form-input" autoComplete="off" value={fields[name]} onChange={e => set(name)(e.target.value)} {...props} />
    </Field>
  )

  const yearInput = (name, label, required = true) =>
    input(name, label, { inputMode: 'numeric', maxLength: 4, placeholder: 'YYYY', required })

  const caseTypeChoice = (
    <Choice label="Case type" value={fields.caseType} onChange={set('caseType')} list={caseTypes} placeholder="Select case type" disabled={!ready} />
  )

  const byBar = fields.mode !== '1'

  return (
    <>
      <form className="card ecs-card ecs-filters" onSubmit={submit}>
        <div className="ecs-grid">
          <Field label="State">
            <Dropdown className="form-input" value={state} onChange={e => move({ state: e.target.value, district: '', complex: '', establishment: '' })}>
              {ECOURT_STATES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </Dropdown>
          </Field>
          <Choice label="District" value={district} list={districts} placeholder="Select district"
            onChange={v => move({ district: v, complex: '', establishment: '' })} />
          <Choice label="Court complex" value={complex} list={complexes} placeholder="Select court complex" disabled={!district}
            onChange={v => move({ complex: v, establishment: '' })} />
          {needsEstablishment && (
            <Choice label="Establishment" value={establishment} list={establishments} placeholder="Select establishment"
              onChange={v => move({ establishment: v })} />
          )}
        </div>

        <div className="ecs-grid ecs-grid--query">
          {mode === 'party' && (
            <>
              {input('name', 'Petitioner or respondent', { minLength: 3, maxLength: 99, required: true })}
              {yearInput('year', 'Registration year')}
            </>
          )}
          {mode === 'caseNumber' && (
            <>
              {caseTypeChoice}
              {input('number', 'Case number', { inputMode: 'numeric', maxLength: 7, required: true })}
              {yearInput('year', 'Year')}
            </>
          )}
          {mode === 'filingNumber' && (
            <>
              {input('number', 'Filing number', { inputMode: 'numeric', maxLength: 7, required: true })}
              {yearInput('year', 'Filing year')}
            </>
          )}
          {mode === 'advocate' && (
            <>
              <Field label="Search by">
                <Dropdown className="form-input" searchable={false} value={fields.mode} onChange={e => set('mode')(e.target.value)}>
                  <option value="1">Advocate name</option>
                  <option value="2">Bar code</option>
                  <option value="3">Date case list</option>
                </Dropdown>
              </Field>
              {!byBar && input('name', 'Advocate name', { minLength: 3, maxLength: 99, required: true })}
              {byBar && input('barState', 'Bar state code', { maxLength: 6, placeholder: 'D', required: true })}
              {byBar && input('barCode', 'Bar number', { inputMode: 'numeric', maxLength: 8, required: true })}
              {byBar && yearInput('barYear', 'Bar year')}
              {fields.mode === '3' && input('date', 'Case list date', { type: 'date', required: true })}
            </>
          )}
          {mode === 'fir' && (
            <>
              <Choice label="Police station" value={fields.policeStation} onChange={set('policeStation')} list={stations}
                placeholder="Select police station" disabled={!ready} />
              {input('number', 'FIR number', { maxLength: 15 })}
              {yearInput('year', 'FIR year', false)}
            </>
          )}
          {mode === 'act' && (
            <>
              <Field label="Find act">
                <div className="ecs-row">
                  <input className="form-input ecs-grow" maxLength={100} value={actQuery} onChange={e => setActQuery(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); set('act')(''); setActSearch(actQuery.trim()) } }} />
                  <button type="button" className="btn-outline" disabled={!ready}
                    onClick={() => { set('act')(''); setActSearch(actQuery.trim()) }}>Find</button>
                </div>
              </Field>
              <Choice label="Act type" value={fields.act} onChange={set('act')} list={acts} placeholder="Select act" disabled={!ready} />
              {input('section', 'Under section', { maxLength: 15 })}
            </>
          )}
          {mode === 'caseType' && (
            <>
              {caseTypeChoice}
              {yearInput('year', 'Year')}
            </>
          )}
          {WITH_STATUS.includes(mode) && !(mode === 'advocate' && fields.mode === '3') && (
            <Field label="Case status">
              <Dropdown className="form-input" searchable={false} value={fields.status} onChange={e => set('status')(e.target.value)}>
                <option value="Pending">Pending</option>
                <option value="Disposed">Disposed</option>
                {!NO_BOTH.includes(mode) && <option value="Both">Both</option>}
              </Dropdown>
            </Field>
          )}
        </div>

        <div className="ecs-actions">
          {problem || listError
            ? <p className="ecs-note ecs-note--error" role="alert">{problem || listError}</p>
            : <p className="ecs-note">{busy ? <Fetching>Fetching from eCourts, this can take a few seconds…</Fetching> : 'Choose the court, then fill in the search details'}</p>}
          <div className="ecs-actions__buttons">
            {listError && <button type="button" className="btn-outline" onClick={() => setAttempt(a => a + 1)}>Try again</button>}
            <button type="submit" className="btn-gold" disabled={busy}>{busy ? <><Icon name="refresh" className="icon--spin" /> Fetching…</> : 'Search cases'}</button>
          </div>
        </div>
      </form>

      {captcha && (
        <div className="card ecs-card">
          <h2 className="ecs-title">Type the CAPTCHA</h2>
          <CaptchaBox image={captcha.captchaImage} note={captcha.message} busy={busy}
            onSubmit={text => run(() => api.caseSearch.answer(captcha.sessionId, text))}
            onRefresh={() => run(() => api.caseSearch.refresh(captcha.sessionId))}
            onCancel={cancel} />
        </div>
      )}

      {result && result.mode === mode && <SavedNote item={result} working={busy} captcha={!!captcha} />}

      {result && result.mode === mode && (result.sections.length > 0
        ? <CaseResults sections={result.sections} onViewCase={onViewCase} />
        : <div className="card ecs-card"><p className="ecs-empty">{result.message || 'No case matches this search'}</p></div>)}

      {idle && active && (
        <>
          <Picks title="Recent searches" items={recent} />
          <SearchGuide mode={mode} />
        </>
      )}
    </>
  )
}
