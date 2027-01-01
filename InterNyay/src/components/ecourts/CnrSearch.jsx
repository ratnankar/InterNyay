import { useEffect, useMemo, useRef, useState } from 'react'
import useSessionState from '../../hooks/useSessionState'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { getErrorMessage } from '../../utils/errorMessages'
import usePdfViewer from '../../hooks/usePdfViewer'
import Icon from '../common/Icon'
import CopyButton from '../common/CopyButton'
import PdfViewerModal from '../common/PdfViewerModal'
import CaptchaBox from './CaptchaBox'
import { isFresh, restartIfExpired } from './freshness'
import { recentCases, savedResult, saveResult } from '../../utils/ecourtSaved'
import { Fetching, SavedNote } from './Fetching'
import { cleanCnr } from '../../utils/text'
import { isMiscCaseNo } from '../misc/miscUtils'
import { Picks, SearchGuide } from './Shortcuts'
import { isClosedCase } from '../../constants/data'
import { formatDate } from '../../utils/dateUtils'
import AddMiscApplicationModal from '../modals/AddMiscApplicationModal'

const LOOKUP_LIFE_MS = 25 * 60 * 1000

const day = iso => iso
  ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  : ''

const dash = v => (v === null || v === undefined || String(v).trim() === '' ? '—' : v)

const orderName = o => `${o.kind === 'FINAL' ? 'judgment' : 'order'}-${o.number}.pdf`
const orderTitle = o => `${o.kind === 'FINAL' ? 'Judgment' : 'Order'} ${o.number}${o.date ? ` · ${day(o.date)}` : ''}`

const caseName = ({ petitioners, respondents, caseNo, cnr }) => (petitioners?.[0] || respondents?.[0]
  ? `${petitioners?.[0] || '…'} v. ${respondents?.[0] || '…'}`
  : caseNo || cnr)

export default function CnrSearch({ picked, onBack }) {
  const { currentUser, cases, openCase, openCaseWindow, openAddFetchedCase, addToast } = useApp()
  const navigate = useNavigate()
  const viewer = usePdfViewer()
  const [cnr, setCnr] = useSessionState('ecs.cnr.input', '')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [captcha, setCaptcha] = useState(null)
  const [result, setResult] = useSessionState('ecs.cnr.result', null)
  const [origin, setOrigin] = useSessionState('ecs.cnr.origin', null)
  const [fetching, setFetching] = useState(null)
  const [fileName, setFileName] = useState('')
  const [adding, setAdding] = useState(null)
  const latest = useRef(0)
  const restart = useRef(null)

  function show(answer) {
    if (answer.status === 'DONE') {
      setResult({ ...answer, at: Date.now() }); setCaptcha(null); setProblem('')
      if (answer.detail?.cnr) {
        const view = answer.view && { ...answer.view, existingCaseId: null, existingMisc: false }
        saveResult(currentUser?.id, `cnr.${cleanCnr(answer.detail.cnr)}`, { detail: answer.detail, view })
      }
    }
    else if (answer.status === 'CAPTCHA') setCaptcha(answer)
    else { setCaptcha(null); setProblem(answer.message || 'This session expired, search again') }
  }

  async function run(call) {
    const id = ++latest.current
    setBusy(true)
    setProblem('')
    try {
      const answer = await restartIfExpired(await call(), restart.current)
      if (id === latest.current) show(answer)
    } catch (e) {
      if (id === latest.current) { setCaptcha(null); setProblem(getErrorMessage(e, 'Could not read the case from eCourts')) }
    } finally {
      if (id === latest.current) setBusy(false)
    }
  }

  function search(raw) {
    const clean = cleanCnr(raw)
    setResult(null)
    setCaptcha(null)
    if (!/^[A-Z0-9]{16}$/.test(clean)) { latest.current++; setBusy(false); setProblem('Enter the 16-character CNR number'); return }
    const before = savedResult(currentUser?.id, `cnr.${clean}`)
    if (before) setResult({ ...before, stale: true, at: Date.now() })
    restart.current = () => api.cases.cnrStart(clean, true)
    run(restart.current)
  }

  useEffect(() => {
    if (result && !isFresh(result)) { setResult(null); setOrigin(null) }
  }, [])

  useEffect(() => {
    if (!picked) return
    setOrigin(picked.back || null)
    setCnr(picked.cnr)
    search(picked.cnr)
  }, [picked])

  const detail = result?.detail
  const stale = !!result?.stale
  const view = result?.view
  const mine = detail && (cases || []).find(c => cleanCnr(c.cnrNo) === cleanCnr(detail.cnr))
  const existingId = mine?.id ?? view?.existingCaseId

  const orders = useMemo(() => [...(view?.orders || [])].sort((a, b) => {
    const byDate = String(b.date || '').localeCompare(String(a.date || ''))
    return byDate || b.number - a.number
  }), [view])

  const misc = isMiscCaseNo(detail?.caseNo)
  const recent = useMemo(() => (detail ? [] : recentCases(currentUser?.id)), [detail, currentUser?.id])

  const pick = value => { setOrigin(null); setCnr(value); search(value); window.scrollTo?.({ top: 0 }) }

  const today = formatDate(new Date())
  const upcoming = c => (c.nextHearing && c.nextHearing >= today ? c.nextHearing : '9999')
  const searched = new Set(recent.map(item => cleanCnr(item.cnr)))
  const yourCases = (cases || [])
    .filter(c => c.cnrNo && !isClosedCase(c) && !searched.has(cleanCnr(c.cnrNo)))
    .sort((a, b) => upcoming(a).localeCompare(upcoming(b)))
    .slice(0, 8)
    .map(c => ({
      key: c.id, icon: 'folder', title: c.title || c.caseNo || c.cnrNo,
      note: `${c.cnrNo}${c.nextHearing ? ` • ${c.nextHearing >= today ? 'Next hearing' : 'Last date'} ${day(c.nextHearing)}` : ''}`,
      onPick: () => pick(c.cnrNo),
    }))

  function add(asApplication) {
    if (Date.now() - result.at > LOOKUP_LIFE_MS) {
      addToast('This result is old. Searching again so the hearing history is saved with the case.', 'error')
      search(detail.cnr)
      return
    }
    if (asApplication) setAdding({ detail, token: result.sessionId })
    else openAddFetchedCase(detail, result.sessionId)
  }

  function applicationAdded(app) {
    setAdding(null)
    setResult(r => r && ({ ...r, view: { ...r.view, existingCaseId: app.caseId, existingMisc: true } }))
    navigate('/misc-applications', { state: { openId: app.id } })
  }

  async function openOrder(o) {
    setFetching(`${o.index}:view`)
    try {
      setFileName(orderName(o))
      await viewer.open(() => api.cases.cnrOrder(result.sessionId, o.index), orderTitle(o))
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not open the order'), 'error')
      if (/expired/i.test(e.message)) search(detail.cnr)
    } finally {
      setFetching(null)
    }
  }

  async function downloadOrder(o) {
    setFetching(`${o.index}:download`)
    try {
      const url = await api.cases.cnrOrder(result.sessionId, o.index)
      const a = document.createElement('a')
      a.href = url
      a.download = `${detail.cnr}-${orderName(o)}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not download the order'), 'error')
      if (/expired/i.test(e.message)) search(detail.cnr)
    } finally {
      setFetching(null)
    }
  }

  const disposed = detail && (/dispos/i.test(detail.status || '') || !!detail.decisionDate)

  const firRaw = detail ? String(detail.firNo || '') : ''
  const firSplit = firRaw.lastIndexOf('/')
  const firNumber = detail ? (detail.firNumber || (firSplit >= 0 ? firRaw.slice(0, firSplit) : firRaw)) : ''
  const firYear = detail ? (detail.firYear || (firSplit >= 0 ? firRaw.slice(firSplit + 1) : '')) : ''

  const highlights = detail ? [
    ['Next hearing', day(detail.nextHearing) || (disposed ? 'Case disposed' : '')],
    ['Court', [detail.courtNo && `Court ${detail.courtNo}`, detail.courtName].filter(Boolean).join(' · ')],
    ['Judge', detail.judge],
  ] : []

  const facts = detail ? [
    ['Case number', detail.caseNo], ['Case type', detail.caseType], ['Nature', detail.caseNature], ['Stage', detail.caseStage],
    ['Filing number', detail.filingNo], ['Filed on', day(detail.filingDate)],
    ['Registration number', detail.registrationNo], ['Registered on', day(detail.registrationDate)],
    ['e-Filing number', detail.efilingNo], ['First hearing', day(detail.firstHearingDate)],
    ['Decided on', day(detail.decisionDate)], ['Nature of disposal', detail.disposalNature],
    ['Acts and sections', detail.actsSections],
  ] : []

  const firFacts = detail ? [['Police station', detail.policeStation], ['FIR number', firNumber], ['FIR year', firYear]] : []

  const parties = (names, advocates) => (
    <>
      <p className="ecs-party__names">{dash((names || []).join(', '))}</p>
      <p className="ecs-muted">Advocate: {dash((advocates || []).join(', '))}</p>
    </>
  )

  return (
    <>
      {adding && <AddMiscApplicationModal initial={adding} onClose={() => setAdding(null)} onCreated={applicationAdded} />}

      <div className="card ecs-card ecs-hero">
        <form className="ecs-row" onSubmit={e => { e.preventDefault(); if (busy) return; setOrigin(null); search(cnr) }}>
          <div className="ecs-cnr">
            <span className="ecs-cnr__icon"><Icon name="search" /></span>
            <input aria-label="CNR number" className="form-input ecs-cnr__input" placeholder="Enter 16-character CNR, e.g. DLND020047882015"
              maxLength={30} value={cnr} autoComplete="off" autoCapitalize="characters" spellCheck={false}
              onChange={e => { setCnr(e.target.value.toUpperCase()); setProblem('') }} />
          </div>
          <button type="submit" className="btn-gold ecs-submit" disabled={busy}>{busy ? <><Icon name="refresh" className="icon--spin" /> Fetching…</> : 'Search case'}</button>
        </form>
        {problem
          ? <p className="ecs-note ecs-note--error" role="alert">{problem}</p>
          : <p className="ecs-note">{busy ? <Fetching>Fetching the case from eCourts, this can take a few seconds…</Fetching> : 'Case status, hearing history and order PDFs straight from eCourts'}</p>}
        {captcha && (
          <CaptchaBox image={captcha.captchaImage} note={captcha.message} busy={busy}
            onSubmit={text => run(() => api.cases.cnrAnswer(captcha.sessionId, text))}
            onRefresh={() => run(() => api.cases.cnrRefresh(captcha.sessionId))}
            onCancel={() => setCaptcha(null)} />
        )}
      </div>

      {!detail && !busy && !captcha && (
        <>
          <Picks title="Your cases" items={yourCases} />
          <Picks title="Recent searches" items={recent.map(item => ({
            key: item.cnr, icon: 'folder', title: caseName(item),
            note: `${item.cnr}${item.nextHearing ? ` • Next hearing ${day(item.nextHearing)}` : ''}`,
            onPick: () => pick(item.cnr),
          }))} />
          <SearchGuide mode="cnr" />
        </>
      )}

      {detail && (
        <>
          <SavedNote item={result} working={busy} captcha={!!captcha} />

          <div className="card ecs-card">
            <div className="ecs-head">
              <div className="ecs-head__main">
                {origin && onBack && (
                  <button type="button" className="ecs-back" aria-label={origin.label} title={origin.label} onClick={() => onBack(origin)}>
                    <Icon name="arrow-left" /> <span>Back</span>
                  </button>
                )}
                <div className="ecs-badges">
                  <span className={`ecs-status ${disposed ? 'ecs-status--closed' : 'ecs-status--live'}`}>{detail.status || (disposed ? 'Disposed' : 'Pending')}</span>
                  {detail.caseStage && <span className="ecs-chip">{detail.caseStage}</span>}
                </div>
                <h2 className="ecs-title">{caseName(detail)}</h2>
                <p className="ecs-cnrline">
                  <span>CNR {detail.cnr}</span>
                  <CopyButton text={detail.cnr} label="Copy" title="Copy CNR" />
                </p>
              </div>
              <div className="ecs-head__action">
                {existingId
                  ? (view?.existingMisc || mine?.miscApplication
                    ? <button type="button" className="btn-outline" onClick={() => navigate('/misc-applications')}>Already in Misc. Applications</button>
                    : <button type="button" className="btn-outline" onClick={() => (mine ? openCase(mine) : openCaseWindow({ id: existingId }))}>Open my case</button>)
                  : (
                    <>
                      {!misc && <button type="button" className="btn-gold" disabled={stale} onClick={() => add(false)}>+ Add this case</button>}
                      <button type="button" className={misc ? 'btn-gold' : 'btn-outline'} disabled={stale} onClick={() => add(true)}>+ Add as application</button>
                    </>
                  )}
              </div>
            </div>

            <div className="ecs-highlights">
              {highlights.map(([label, value]) => (
                <div key={label} className="ecs-highlight"><span>{label}</span><strong>{dash(value)}</strong></div>
              ))}
            </div>

            <dl className="ecs-facts">
              {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{dash(value)}</dd></div>)}
            </dl>
          </div>

          <div className="ecs-parties">
            <div className="card ecs-card ecs-party"><h3>Petitioner</h3>{parties(detail.petitioners, detail.petitionerAdvocates)}</div>
            <div className="card ecs-card ecs-party"><h3>Respondent</h3>{parties(detail.respondents, detail.respondentAdvocates)}</div>
          </div>

          <div className="card ecs-card">
            <div className="ecs-head">
              <h3 className="ecs-title">FIR details</h3>
            </div>
            <dl className="ecs-facts ecs-facts--plain">
              {firFacts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{dash(value)}</dd></div>)}
            </dl>
          </div>

          {view && (
            <div className="card ecs-card">
              <div className="ecs-head">
                <h3 className="ecs-title">Hearing history</h3>
                <span className="ecs-count">{(view.history || []).length}</span>
              </div>
              {(view.history || []).length === 0 ? <p className="ecs-empty">—</p> : (
              <div className="admin__table-wrap ecs-table-wrap">
                <table className="admin__table ecs-table">
                  <thead><tr><th>Business on</th><th>Next date</th><th>Purpose</th><th>Judge</th></tr></thead>
                  <tbody>
                    {[...view.history].reverse().map((h, i) => (
                      <tr key={i}>
                        <td>{day(h.businessOn) || '—'}</td>
                        <td>{day(h.hearingDate) || '—'}</td>
                        <td>{h.purpose || '—'}</td>
                        <td>{h.judge || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          )}
          {view && (
            <div className="card ecs-card">
              <div className="ecs-head">
                <h3 className="ecs-title">Orders and judgments</h3>
                <span className="ecs-count">{orders.length}</span>
              </div>
              {orders.length === 0 ? <p className="ecs-empty">—</p> : (
              <div className="admin__table-wrap ecs-table-wrap">
                <table className="admin__table ecs-table">
                  <thead><tr><th>No.</th><th>Type</th><th>Order date</th><th className="ecs-table__end">PDF</th></tr></thead>
                  <tbody>
                    {orders.map(o => (
                      <tr key={o.index}>
                        <td>{o.number}</td>
                        <td><span className={`ecs-chip${o.kind === 'FINAL' ? ' ecs-chip--final' : ''}`}>{o.kind === 'FINAL' ? 'Judgment' : 'Order'}</span></td>
                        <td>{day(o.date) || '—'}</td>
                        <td className="ecs-table__end">
                          {o.pdf ? (
                            <div className="ecs-pdfbtns">
                              <button type="button" className="btn-outline btn-outline--sm" disabled={!!fetching || stale} onClick={() => openOrder(o)}>
                                {fetching === `${o.index}:view` ? <><Icon name="refresh" className="icon--spin" /> Fetching…</> : <><Icon name="pdf" /> View</>}
                              </button>
                              <button type="button" className="btn-outline btn-outline--sm" disabled={!!fetching || stale} onClick={() => downloadOrder(o)}>
                                {fetching === `${o.index}:download` ? <><Icon name="refresh" className="icon--spin" /> Fetching…</> : <><Icon name="download" /> Download</>}
                              </button>
                            </div>
                          ) : <span className="ecs-muted">Not available</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          )}

        </>
      )}

      <PdfViewerModal viewer={viewer.viewer} onClose={viewer.close} fileName={fileName} />
    </>
  )
}
