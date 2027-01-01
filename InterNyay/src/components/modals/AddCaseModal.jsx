import { useEffect, useMemo, useRef, useState } from 'react'
import ChangeHolderNumber from './ChangeHolderNumber'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import {
  CASE_NATURES,
  PARTY_SIDES,
  SIDE_ACCUSED,
  SIDE_COMPLAINANT,
  caseTypeOptions,
  composeCaseTitle,
  isNiAct138Complaint,
  isPoliceChallan,
  reliefOptions,
  sideSubType,
} from '../../constants/caseCatalog'
import { judgesForRoom } from '../../utils/courtMatch'
import { hasCorporatePanelClient } from '../../utils/caseClients'
import { partySubText, toFormParty } from '../../utils/caseParties'
import { cnrCaseTitle, cnrDetailToForm } from '../../utils/cnrPrefill'
import { isMiscCaseNo } from '../misc/miscUtils'
import { useCourts, useDefaultCourt, getDistricts, getCourtNosByBuilding, caseRoom, buildingWithFloor, hasNamedDistricts, isHighCourt, isJuvenileBoard, stateOf, courtsInState, highCourtsIn, firstCourtIn } from '../../constants/courts'
import { CHEQUE_BOUNCE_REASONS, WITHDRAWN_STATUS, DISPOSAL_OUTCOMES } from '../../constants/data'
import CaseFeeSection from './CaseFeeSection'
import FileNumbersModal from './FileNumbersModal'
import PartyDetailsModal from './PartyDetailsModal'
import { AddPartyTypePrompt, CaseAddModePrompt, ClientSearchPrompt } from './NewCasePrompts'
import useUnsavedGuard from '../../hooks/useUnsavedGuard'
import { getErrorMessage } from '../../utils/errorMessages'
import HearingDateInput from '../common/HearingDateInput'
import PoliceStationInput from '../common/PoliceStationInput'
import SuggestInput from '../common/SuggestInput'
import Dropdown from '../common/Dropdown'
import CaseStatusSelect from '../common/CaseStatusSelect'
import Req from '../common/Req'

import Icon from '../common/Icon'
import ModalPortal from '../../components/common/ModalPortal'
import ClearableDateInput from '../common/ClearableDateInput'
import { cleanCnr } from '../../utils/text'
import { KEY_SEP, roomKey } from '../../utils/roomKey'
import StateSelect from '../common/StateSelect'

function ChallanDetails({ form, setForm }) {
  return (
    <div className="case-challan">
      <p className="case-challan__title">Police Challan Details</p>

      <div>
        <label className="form-label">FIR No.</label>
        <input aria-label="FIR No."
          className="form-input"
          placeholder="e.g. 123/2024"
          maxLength={100}
          value={form.firNo}
          onChange={e => setForm(f => ({ ...f, firNo: e.target.value }))}
        />
      </div>

      <div>
        <label className="form-label">Section</label>
        <input aria-label="Section"
          className="form-input"
          placeholder="e.g. 303(2) BNS"
          maxLength={255}
          value={form.firSection}
          onChange={e => setForm(f => ({ ...f, firSection: e.target.value, actsSections: e.target.value }))}
        />
      </div>

      <div>
        <label className="form-label">Police Station</label>
        <PoliceStationInput
          placeholder="Start typing a station…"
          maxLength={255}
          value={form.policeStation}
          onChange={policeStation => setForm(f => ({ ...f, policeStation }))}
        />
      </div>
    </div>
  )
}

function ChequeDetails({ form, setForm }) {
  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }))

  return (
    <div className="case-sec138">
      <p className="case-challan__title">Cheque Dishonour Details (Sec 138 NI Act)</p>

      <div>
        <label className="form-label">Cheque Number</label>
        <input aria-label="Cheque Number"
          className="form-input"
          placeholder="e.g. 004512"
          maxLength={50}
          value={form.chequeNo}
          onChange={set('chequeNo')}
        />
      </div>

      <div>
        <label className="form-label">Cheque Date</label>
        <ClearableDateInput aria-label="Cheque Date" className="form-input"  value={form.chequeDate} onChange={set('chequeDate')} />
      </div>

      <div>
        <label className="form-label">Memo Date</label>
        <ClearableDateInput aria-label="Memo Date" className="form-input"  value={form.memoDate} onChange={set('memoDate')} />
      </div>

      <div>
        <label className="form-label">Bouncing Reason</label>
        <SuggestInput
          value={form.bouncingReason}
          onChange={v => setForm(f => ({ ...f, bouncingReason: v }))}
          options={CHEQUE_BOUNCE_REASONS}
          placeholder="Select a common reason or type your own"
          maxLength={255}
        />
      </div>

      <div>
        <label className="form-label">Claim Amount</label>
        <div className="form-input-wrap">
          <span className="form-input-prefix">₹</span>
          <input
            className="form-input form-input--prefix"
            type="number"
            min="0"
            step="0.01"
            placeholder="e.g. 500000"
            value={form.claimAmount}
            onChange={set('claimAmount')}
          />
        </div>
      </div>

      <div>
        <label className="form-label">Notice Date</label>
        <ClearableDateInput aria-label="Notice Date" className="form-input"  value={form.noticeDate} onChange={set('noticeDate')} />
      </div>
    </div>
  )
}

function ClientPicker({ ourLabel, allowNonClient }) {
  const { showAddCase, caseClients, removeCaseClient, unmarkCaseClient, newCaseForm, setNewCaseForm, startMarkAsClient } = useApp()

  const [searchOpen, setSearchOpen] = useState(false)
  const [nonClientPopup, setNonClientPopup] = useState(null)
  const [chooserOpen, setChooserOpen] = useState(false)

  useEffect(() => { setSearchOpen(false); setNonClientPopup(null); setChooserOpen(false) }, [showAddCase])

  const nonClients = newCaseForm.nonClients

  function saveNonClient(d) {
    setNewCaseForm(f => ({
      ...f,
      nonClients: nonClientPopup === 'new'
        ? [...f.nonClients, { ...toFormParty(d), subType: sideSubType(f.clientSide, f.caseNature) }]
        : f.nonClients.map(n => (n.key === nonClientPopup ? { ...n, ...d } : n)),
    }))
    setNonClientPopup(null)
  }

  function removeNonClient(key) {
    setNewCaseForm(f => ({
      ...f,
      nonClients: f.nonClients.filter(n => n.key !== key),
    }))
  }

  return (
    <div className="case-parties__client">
      {(caseClients.length > 0 || nonClients.length > 0) && (
        <div className="client-selected-list">
          {caseClients.map(cl => (
            <div key={cl.id} className="client-selected">
              <div className="client-selected__avatar">
                <Icon name="user" />
              </div>
              <div className="client-selected__info">
                <p className="client-selected__name">
                  {newCaseForm.clientCaseNames?.[cl.id] || cl.name}
                </p>
                <p className="client-selected__email">{cl.email}</p>
                {newCaseForm.clientCaseNames?.[cl.id] && (
                  <p className="client-selected__email">Saved as {cl.name} in your clients</p>
                )}
              </div>
              <div className="client-selected__actions">
                {newCaseForm.markedParties?.[cl.id] && (
                  <button type="button" className="btn-outline" onClick={() => unmarkCaseClient(cl.id)}>
                    Not a client
                  </button>
                )}
                <button type="button" className="btn-outline" onClick={() => removeCaseClient(cl.id)}>
                  Remove
                </button>
              </div>
            </div>
          ))}

          {nonClients.map(n => (
            <div key={n.key} className="client-selected client-selected--nonclient">
              <div className="client-selected__avatar">
                <Icon name="user" />
              </div>
              <div className="client-selected__info">
                <p className="client-selected__name">
                  {n.name}
                  <span className="client-selected__tag client-selected__tag--muted">Not a client</span>
                </p>
                <p className="client-selected__email">{partySubText(n) || 'Not saved in your clients'}</p>
              </div>
              <div className="client-selected__actions">
                <button type="button" className="btn-outline" onClick={() => startMarkAsClient(n)}>Mark as client</button>
                <button type="button" className="btn-outline" onClick={() => setNonClientPopup(n.key)}>Edit</button>
                <button type="button" className="btn-outline" onClick={() => removeNonClient(n.key)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {caseClients.length === 0 && nonClients.length === 0 && (
        <button
          type="button"
          className="form-input opposing-field client-search-field"
          onClick={() => setSearchOpen(true)}
        >
          <span className="opposing-field__placeholder">Click to search client…</span>
        </button>
      )}

      {(allowNonClient || caseClients.length > 0) && (
        <div className="client-add-row">
          <button
            type="button"
            className="btn-outline"
            onClick={() => (allowNonClient ? setChooserOpen(true) : setSearchOpen(true))}
          >
            {allowNonClient ? '+ Add' : '+ Add another client'}
          </button>
        </div>
      )}

      {chooserOpen && (
        <AddPartyTypePrompt
          ourLabel={ourLabel}
          hasClient={caseClients.length > 0}
          onClose={() => setChooserOpen(false)}
          onClient={() => { setChooserOpen(false); setSearchOpen(true) }}
          onNonClient={() => { setChooserOpen(false); setNonClientPopup('new') }}
        />
      )}

      {searchOpen && <ClientSearchPrompt onClose={() => setSearchOpen(false)} />}

      {nonClientPopup && (
        <PartyDetailsModal
          title="Non-client Details"
          partyLabel={ourLabel}
          note="Not saved in your clients. You can mark them as a client later."
          initial={nonClients.find(n => n.key === nonClientPopup)}
          onClose={() => setNonClientPopup(null)}
          onSave={saveNonClient}
        />
      )}
    </div>
  )
}

function OpponentList({ partyLabel }) {
  const { newCaseForm, setNewCaseForm } = useApp()

  const opponents = newCaseForm.opponents
  const [popup, setPopup] = useState(null)

  function save(d) {
    setNewCaseForm(f => ({
      ...f,
      opponents: popup === 'new'
        ? [...f.opponents, toFormParty(d)]
        : f.opponents.map(o => (o.key === popup ? { ...o, ...d } : o)),
    }))
    setPopup(null)
  }

  function remove(key) {
    setNewCaseForm(f => ({
      ...f,
      opponents: f.opponents.filter(o => o.key !== key),
    }))
  }

  return (
    <div className="case-parties__opponents">
      {opponents.length > 0 && (
        <div className="client-selected-list">
          {opponents.map(o => (
            <div key={o.key} className="client-selected">
              <div className="client-selected__avatar">
                <Icon name="user" />
              </div>
              <div className="client-selected__info">
                <p className="client-selected__name">
                  {o.name}
                </p>
                <p className="client-selected__email">{partySubText(o) || 'No other details'}</p>
              </div>
              <div className="client-selected__actions">
                <button type="button" className="btn-outline" onClick={() => setPopup(o.key)}>Edit</button>
                <button type="button" className="btn-outline" onClick={() => remove(o.key)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {opponents.length === 0 ? (
        <button type="button" className="form-input opposing-field" onClick={() => setPopup('new')}>
          <span className="opposing-field__placeholder">Click to add name, father name, address and phone</span>
          <span className="opposing-field__edit" aria-hidden="true"><Icon name="edit" /></span>
        </button>
      ) : (
        <button type="button" className="btn-outline client-add-more" onClick={() => setPopup('new')}>
          + Add another opponent
        </button>
      )}

      {popup && (
        <PartyDetailsModal
          title="Opposite Party Details"
          partyLabel={partyLabel}
          initial={opponents.find(o => o.key === popup)}
          onClose={() => setPopup(null)}
          onSave={save}
        />
      )}
    </div>
  )
}

const breakSlashes = text => String(text).replace(/\//g, '/\u200b')

function PartiesSection() {
  const { newCaseForm, setNewCaseForm, caseClients, changeClientSide, editingCaseId, cases } = useApp()

  const side = newCaseForm.clientSide
  const [complainantSide, accusedSide] = PARTY_SIDES

  const byCnr = newCaseForm.addMode === 'CNR'
  const optional = (!editingCaseId && byCnr) || (!!editingCaseId && cases.find(c => c.id === editingCaseId)?.clientId == null)
  const courtTitle = byCnr ? cnrCaseTitle(newCaseForm.cnrDetail) : ''

  const autoTitle = courtTitle || composeCaseTitle({
    clientSide: side,
    ourNames: [...caseClients.map(c => c.name), ...newCaseForm.nonClients.map(n => n.name)],
    opposingNames: newCaseForm.opponents.map(o => o.name),
    withState: isPoliceChallan(newCaseForm.reliefSought),
  })

  const edited = !!newCaseForm.titleEdited
  const title = edited ? newCaseForm.title : autoTitle

  const theirLabel = side === SIDE_COMPLAINANT ? accusedSide.label : complainantSide.label
  const ourLabel = side === SIDE_COMPLAINANT ? complainantSide.label : accusedSide.label

  return (
    <div className="client-section case-parties form-grid-full">
      <p className="case-parties__title">
        {breakSlashes(complainantSide.label)} v. {breakSlashes(accusedSide.label)}{!optional && ' *'}
      </p>

      <div className="case-parties__side">
        <span className="case-parties__side-label">Our client is the</span>
        <div className="fee-type-toggle case-parties__toggle">
          {PARTY_SIDES.map(p => (
            <button aria-pressed={!!(side === p.value)}
              key={p.value}
              type="button"
              className={`fee-type-btn${side === p.value ? ' fee-type-btn--active' : ''}`}
              onClick={() => changeClientSide(p.value)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="case-parties__party">
        <label className="form-label">
          {breakSlashes(complainantSide.label)}{!optional && <Req />}
          <span className="case-parties__hint">
            {side === SIDE_COMPLAINANT
              ? (optional ? ' — our client, optional' : ' — our client')
              : (optional ? ' — opposite parties, optional' : ' — opposite parties, add one or more')}
          </span>
        </label>
        {side === SIDE_COMPLAINANT
          ? <ClientPicker ourLabel={ourLabel} allowNonClient />
          : <OpponentList partyLabel={theirLabel} />}
      </div>

      <div className="case-parties__vs" aria-hidden="true">v.</div>

      <div className="case-parties__party">
        <label className="form-label">
          {breakSlashes(accusedSide.label)}{!optional && <Req />}
          <span className="case-parties__hint">
            {side === SIDE_ACCUSED
              ? (optional ? ' — our client, optional' : ' — our client')
              : (optional ? ' — opposite parties, optional' : ' — opposite parties, add one or more')}
          </span>
        </label>
        {side === SIDE_ACCUSED
          ? <ClientPicker ourLabel={ourLabel} allowNonClient />
          : <OpponentList partyLabel={theirLabel} />}
      </div>

      <div className="case-parties__preview">
        <label className="form-label" htmlFor="case-title-input">
          Case title
          <span className="case-parties__hint">
            {edited
              ? ' — edited by you'
              : (courtTitle ? ' — taken from eCourts, you can edit it' : ' — made from the names above, you can edit it')}
          </span>
        </label>
        <div className="case-title-row">
          <input
            id="case-title-input"
            className="form-input"
            type="text"
            maxLength={500}
            value={title}
            placeholder="Case title"
            onChange={e => setNewCaseForm(f => ({ ...f, title: e.target.value, titleEdited: true }))}
            onBlur={() => { if (edited && !title.trim()) setNewCaseForm(f => ({ ...f, title: '', titleEdited: false })) }}
          />
          {edited && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => setNewCaseForm(f => ({ ...f, title: '', titleEdited: false }))}
            >
              {courtTitle ? 'Use eCourts title' : 'Use auto title'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function FileNumberField({ form, setForm }) {
  const { caseClients, editingCaseId, cases, setCases, addToast } = useApp()
  const [windowOpen, setWindowOpen] = useState(false)
  const [holders, setHolders] = useState([])
  const [swapping, setSwapping] = useState(false)

  const panel = hasCorporatePanelClient(caseClients)
  const kept = !panel && (form.fileNoOrigin === 'auto' || form.fileNoOrigin === 'legacy')
  const numbered = !panel && !kept
  const typed = !panel && !!form.fileNoManual
  const none = !panel && !!form.noFileNo

  useEffect(() => {
    if (panel) return undefined

    let alive = true
    api.cases.fileNumbers()
      .then(res => {
        if (!alive) return
        setHolders(res.occupied || [])
        if (numbered) setForm(f => (f.fileSeq ? f : { ...f, fileSeq: res.nextNumber }))
      })
      .catch(() => { })

    return () => { alive = false }
  }, [panel, numbered, setForm, editingCaseId])

  if (panel) {
    return (
      <div>
        <label className="form-label">
          File Number
          <span className="case-parties__hint"> — Corporate Panel, type manually</span>
        </label>
        <div className="file-no-row">
          <input
            className="form-input"
            placeholder="e.g. FILE/2024/045"
            maxLength={255}
            value={form.fileNo}
            onChange={e => setForm(f => ({ ...f, fileNo: e.target.value }))}
          />
        </div>
      </div>
    )
  }

  const shownNumber = none ? '' : typed || kept ? form.fileNo : (form.fileSeq ?? '')
  const typedNumber = /^[1-9]\d{0,8}$/.test((form.fileNo || '').trim()) ? Number((form.fileNo || '').trim()) : undefined
  const selected = none ? undefined : typed || kept ? typedNumber : form.fileSeq

  let hint = ' — suggested, type to change, empty for none'
  if (none) hint = ' — optional, saved without a file number'
  else if (typed) hint = ' — changed by you'
  else if (kept) hint = ' — type to change, empty for none'

  function pick(number) {
    setForm(f => (numbered && number === f.fileSeq
      ? { ...f, fileNo: '', fileNoManual: false, noFileNo: false, exchangeFileNo: false }
      : { ...f, fileNo: String(number), fileNoManual: true, noFileNo: false, exchangeFileNo: false }))
    setWindowOpen(false)
  }

  const editingCase = editingCaseId ? cases.find(c => c.id === editingCaseId) : null
  const isClosed = !!editingCase && /^(decided|withdrawn)$/i.test((editingCase.status || '').trim())
  const hasOwnNumber = !!editingCase && editingCase.fileSeq != null
  const canExchange = !isClosed

  const taken = typedNumber != null && selected === typedNumber
    ? holders.find(h => h.number === typedNumber && h.caseId !== editingCaseId)
    : undefined
  const takenByPicked = !!form.exchangeFileNo && typedNumber != null
    ? holders.find(h => h.number === typedNumber && h.caseId !== editingCaseId)
    : undefined
  const heldBy = takenByPicked || taken

  async function exchangeNow(number) {
    const updated = await api.cases.exchangeFileNumber(editingCaseId, number)
    setCases(prev => prev.map(c => updated.find(u => u.id === c.id) || c))
    const mine = updated.find(u => u.id === editingCaseId)
    setForm(f => ({ ...f, fileNo: String(mine.fileSeq), fileSeq: mine.fileSeq, fileNoOrigin: 'auto', fileNoManual: false, noFileNo: false, exchangeFileNo: false }))
    api.cases.fileNumbers().then(res => setHolders(res.occupied || [])).catch(() => { })
    addToast(`File number ${number} exchanged`)
  }

  async function exchangeTyped() {
    if (!heldBy) return
    if (hasOwnNumber) {
      setSwapping(true)
      try { await exchangeNow(heldBy.number) } catch (e) { addToast(getErrorMessage(e, 'Could not exchange the file number'), 'error') } finally { setSwapping(false) }
    } else {
      setForm(f => ({ ...f, exchangeFileNo: !f.exchangeFileNo }))
    }
  }

  const handOver = hasOwnNumber ? editingCase.fileSeq : (holders.reduce((m, h) => Math.max(m, h.number), 0) + 1)

  return (
    <div>
      <label className="form-label">
        File Number
        <span className="case-parties__hint">{hint}</span>
      </label>

      <div className="file-no-row">
        <input
          className="form-input"
          maxLength={255}
          value={shownNumber}
          placeholder={none ? 'No file number' : 'e.g. 25 or FILE/2024/045'}
          onChange={e => setForm(f => ({ ...f, fileNo: e.target.value, fileNoManual: true, noFileNo: false, exchangeFileNo: false }))}
          onBlur={() => setForm(f => (f.fileNoManual && !(f.fileNo || '').trim()
            ? { ...f, fileNo: '', fileNoManual: false, noFileNo: true } : f))}
        />
        <button type="button" className="btn-outline" onClick={() => setWindowOpen(true)}>
          File numbers
        </button>
      </div>

      {heldBy && (
        <div className="file-no-clash">
          <span className="file-no-clash__msg">
            {form.exchangeFileNo ? (
              <>
                File number {heldBy.number} is held by <strong>{heldBy.caseTitle}</strong>
                {heldBy.caseNo ? ` (${heldBy.caseNo})` : ''}. On saving, that case moves to number {handOver}.
              </>
            ) : (
              <>
                File number {heldBy.number} is already held by <strong>{heldBy.caseTitle}</strong>
                {heldBy.caseNo ? ` (${heldBy.caseNo})` : ''}.
              </>
            )}
          </span>
          <div className="file-no-clash__actions">
            {canExchange && (
              <button type="button" className="btn-outline btn-outline--sm" disabled={swapping} onClick={exchangeTyped}>
                {swapping ? 'Exchanging…' : form.exchangeFileNo ? 'Undo exchange' : 'Exchange numbers'}
              </button>
            )}
            {!form.exchangeFileNo && (
              <ChangeHolderNumber
                holder={{ caseId: heldBy.caseId, caseTitle: heldBy.caseTitle }}
                suggested={holders.reduce((m, h) => Math.max(m, h.number), 0) + 1}
                onChanged={() => api.cases.fileNumbers().then(res => setHolders(res.occupied || [])).catch(() => { })}
              />
            )}
          </div>
        </div>
      )}

      {windowOpen && (
        <FileNumbersModal
          selected={selected}
          onClose={() => setWindowOpen(false)}
          onPick={pick}
        />
      )}
    </div>
  )
}

export default function AddCaseModal() {
  const { courtNames, states, rows: courtRows } = useCourts()
  const {
    showAddCase, setShowAddCase, scanCnr, setScanCnr,
    fetchedCnr, setFetchedCnr,
    newCaseForm, setNewCaseForm,
    remapClientSubTypes,
    handleSaveCase,
    editingCaseId, resetCaseModal,
    isAssociate, caseClients,
    addToast, currentUser, cases,
  } = useApp()

  const preferred = useDefaultCourt()
  const prefilled = useRef(false)
  const autoFilled = useRef(false)
  useEffect(() => {
    if (!showAddCase) { prefilled.current = false; return }
    if (prefilled.current || editingCaseId || !preferred.ready || !preferred.court) return
    prefilled.current = true
    if (newCaseForm.court) return
    autoFilled.current = true
    setNewCaseForm(f => (f.court ? f : { ...f, court: preferred.court, district: preferred.district }))
  }, [showAddCase, editingCaseId, preferred.ready, preferred.court, preferred.district, setNewCaseForm])

  const [courtNumbers, setCourtNumbers] = useState([])
  const [judgesLoading, setJudgesLoading] = useState(false)

  const { court: formCourt, district: formDistrict } = newCaseForm

  useEffect(() => {
    if (!showAddCase || !formCourt || !formDistrict) {
      setCourtNumbers([])
      setJudgesLoading(false)
      return undefined
    }

    let alive = true
    setJudgesLoading(true)
    api.judgesList.courtNumbers({ court: formCourt, district: formDistrict })
      .then(rows => { if (alive) setCourtNumbers(Array.isArray(rows) ? rows : []) })
      .catch(() => { if (alive) setCourtNumbers([]) })
      .finally(() => { if (alive) setJudgesLoading(false) })

    return () => { alive = false }
  }, [showAddCase, formCourt, formDistrict])

  const caseCourtNoGroups = useMemo(() => {
    const groups = getCourtNosByBuilding(formCourt, formDistrict).map(g => ({ ...g, rooms: [...g.rooms] }))
    const no = (newCaseForm.courtNo || '').trim()
    if (!no) return groups
    const room = caseRoom({ court: formCourt, district: formDistrict, courtNo: no, building: newCaseForm.building, floor: newCaseForm.floor })
    const listed = groups.some(g => g.building === room.building && g.rooms.some(r => r.courtNo === no && r.floor === room.floor))
    if (listed) return groups
    let g = groups.find(x => x.building === room.building)
    if (!g) { g = { building: room.building, rooms: [], courtNos: [] }; groups.push(g) }
    g.rooms.push({ courtNo: no, floor: room.floor })
    return groups
  }, [courtRows, formCourt, formDistrict, newCaseForm.courtNo, newCaseForm.building, newCaseForm.floor])

  useEffect(() => {
    const no = (newCaseForm.courtNo || '').trim()
    if (!no || !formCourt || (newCaseForm.building && newCaseForm.floor)) return
    const room = caseRoom({ court: formCourt, district: formDistrict, courtNo: no, building: newCaseForm.building, floor: newCaseForm.floor })
    if (room.building && (room.building !== newCaseForm.building || room.floor !== newCaseForm.floor)) {
      autoFilled.current = true
      setNewCaseForm(f => ({ ...f, building: room.building, floor: room.floor }))
    }
  }, [courtRows, formCourt, formDistrict, newCaseForm.courtNo, newCaseForm.building, newCaseForm.floor])

  function roomLabel(g, r) {
    const names = [...new Set(
      judgesForRoom(courtNumbers, { courtNo: r.courtNo, building: g.building, floor: r.floor })
        .map(j => (j.judgeName || '').trim())
        .filter(Boolean)
    )]
    return names.length ? `Court No. ${r.courtNo} — ${names.join(' / ')}` : `Court No. ${r.courtNo}`
  }

  const [stage, setStage] = useState(0)

  useEffect(() => { if (!showAddCase) { setStage(0); setScanCnr('') } }, [showAddCase])

  const { fileSeq: _fileSeq, ...formWithoutAutoNumber } = newCaseForm
  const caseSignature = JSON.stringify({
    form: formWithoutAutoNumber, clients: caseClients.map(c => c.id),
  })
  const caseBaseline = useRef(null)
  useEffect(() => { caseBaseline.current = showAddCase ? caseSignature : null }, [showAddCase, editingCaseId, stage])
  useEffect(() => {
    if (!autoFilled.current) return
    autoFilled.current = false
    if (showAddCase) caseBaseline.current = caseSignature
  }, [caseSignature])

  const { requestClose, dialog, overlayHandlers } = useUnsavedGuard({
    dirty: showAddCase && caseBaseline.current !== null && caseSignature !== caseBaseline.current,
    onSave: handleSaveCase,
    onDiscard: closeModal,
  })

  function onCnrFetched(detail, token) {
    setNewCaseForm(f => ({ ...f, ...cnrDetailToForm(detail, { advocateName: currentUser?.name }), addMode: 'CNR', lookupToken: token }))
    setStage(1)
  }

  function onCnrFailed(cnr, message) {
    addToast(`${message || 'Could not fetch the case from eCourts'}. Fill in the case details manually.`, 'error')
    setNewCaseForm(f => ({ ...f, cnrNo: cnr, addMode: 'MANUAL', cnrDetail: null, lookupToken: '' }))
    setStage(1)
  }

  useEffect(() => {
    if (!showAddCase || !fetchedCnr) return
    onCnrFetched(fetchedCnr.detail, fetchedCnr.token)
    setFetchedCnr(null)
  }, [showAddCase, fetchedCnr])

  const hasCnr = cnr => (cases || []).some(c => cleanCnr(c.cnrNo) === cnr)

  if (!showAddCase || fetchedCnr) return null

  if (!editingCaseId && stage === 0) {
    return (
      <CaseAddModePrompt
        onClose={closeModal}
        onManual={() => { setNewCaseForm(f => ({ ...f, addMode: 'MANUAL' })); setStage(1) }}
        onFetched={onCnrFetched}
        onFailed={onCnrFailed}
        hasCnr={hasCnr}
        initialCnr={scanCnr}
      />
    )
  }

  const isEditing = !!editingCaseId
  const juvenileBoard = isJuvenileBoard(newCaseForm.court)
  const reliefs = reliefOptions(newCaseForm.caseNature)
  const caseTypes = caseTypeOptions(newCaseForm.caseNature, newCaseForm.reliefSought)

  function changeNature(caseNature) {
    if (caseNature === newCaseForm.caseNature) return

    setNewCaseForm(f => ({ ...f, caseNature, reliefSought: '', caseType: '', firNo: '', firSection: '', policeStation: '' }))

    remapClientSubTypes(newCaseForm.clientSide, caseNature)
  }

  function changeRelief(reliefSought) {
    setNewCaseForm(f => {
      const types = caseTypeOptions(f.caseNature, reliefSought)

      return {
        ...f,
        reliefSought,
        caseType: types.length === 1 ? types[0] : '',
        ...(isPoliceChallan(reliefSought)
          ? (f.firSection ? (f.actsSections ? {} : { actsSections: f.firSection }) : { firSection: (f.actsSections || '').slice(0, 1000) })
          : { firNo: '', firSection: '', policeStation: '' }),
      }
    })
  }

  function changeCourt(court) {
    setNewCaseForm(f => ({ ...f, court, district: preferred.districtOf(court) || getDistricts(court)[0] || '', courtNo: '', building: '', floor: '' }))
  }

  const formState = stateOf(newCaseForm.court)
  const stateCourts = courtsInState(courtNames, formState)
  const stateHighCourts = highCourtsIn(formState)

  function changeState(state) {
    const court = firstCourtIn(state, preferred.courts)
    if (court) changeCourt(court)
  }

  function closeModal() {
    setShowAddCase(false)
    resetCaseModal()
  }

  return (
    <>
    <ModalPortal>
      <div className="overlay" {...overlayHandlers}>
        <div className="modal modal--case" onClick={e => e.stopPropagation()}>

          <div className="modal__header">
            <h2 className="modal__title">{isEditing ? 'Edit Case' : 'Add New Case'}</h2>
            <button type="button" aria-label="Close" title="Close" className="btn-icon" onClick={requestClose}><Icon name="close" /></button>
          </div>

          {!isEditing && (
            <div className="case-age u-mb-16">
              {newCaseForm.addMode === 'CNR' && newCaseForm.cnrDetail ? (
                <>
                  <p className="case-parties__hint">
                    Details taken from eCourts for CNR {newCaseForm.cnrNo}. Check them; adding a client is optional.
                    {' '}{newCaseForm.cnrDetail.hearingCount} hearing {newCaseForm.cnrDetail.hearingCount === 1 ? 'date' : 'dates'} and{' '}
                    {newCaseForm.cnrDetail.orderCount} {newCaseForm.cnrDetail.orderCount === 1 ? 'order' : 'orders'} are
                    added when you save the case; the order PDFs are downloaded in the background.
                  </p>
                  {(newCaseForm.cnrDetail.petitioners.length > 0 || newCaseForm.cnrDetail.respondents.length > 0) && (
                    <p className="case-parties__hint u-mt-6">
                      Petitioner: {newCaseForm.cnrDetail.petitioners.join(', ') || '—'}
                      {newCaseForm.cnrDetail.petitionerAdvocates.length > 0 && ` (Advocate: ${newCaseForm.cnrDetail.petitionerAdvocates.join(', ')})`}
                      {' · '}
                      Respondent: {newCaseForm.cnrDetail.respondents.join(', ') || '—'}
                      {newCaseForm.cnrDetail.respondentAdvocates.length > 0 && ` (Advocate: ${newCaseForm.cnrDetail.respondentAdvocates.join(', ')})`}
                    </p>
                  )}
                  {isMiscCaseNo(newCaseForm.cnrDetail.caseNo) && (
                    <p className="form-hint">This is a misc. application with its own CNR. It will be added to Misc. Applications, not to Cases, and updates from eCourts like a case.</p>
                  )}
                  {newCaseForm.cnrDetail.status !== 'Pending' && (
                    <p className="case-parties__hint u-mt-6">
                      eCourts shows this case as {newCaseForm.cnrDetail.status}; it is added with that status.
                    </p>
                  )}
                </>
              ) : (
                <p className="case-parties__hint">
                  Fill in the case details. The hearing dates and orders of a case added by hand are not brought in;
                  add the case by CNR to get them from eCourts.
                </p>
              )}
            </div>
          )}

          {isEditing && (
            <div className="case-modal-status">
              <CaseStatusSelect
                id="case-modal-status"
                status={newCaseForm.status}
                onChange={next => setNewCaseForm(f => ({ ...f, status: next }))}
              />
              {newCaseForm.status === WITHDRAWN_STATUS && (
                <p className="case-parties__hint u-mt-6">
                  Withdrawn: the hearing date is taken off the calendar (kept in the hearing history)
                  and the file number is released when you save.
                </p>
              )}
            </div>
          )}

          <div className="form-grid-2 form-grid-2--case">
            <div>
              <label className="form-label">Case Nature</label>
              <Dropdown aria-label="Case Nature" className="form-input" touchSearch={false} value={newCaseForm.caseNature} onChange={e => changeNature(e.target.value)}>
                <option value="">Select Case Nature</option>
                {CASE_NATURES.map(n => <option key={n} value={n}>{n}</option>)}
              </Dropdown>
            </div>
            <div>
              <label className="form-label">Relief Sought</label>
              <Dropdown aria-label="Relief Sought"
                className="form-input"
                value={newCaseForm.reliefSought}
                disabled={!newCaseForm.caseNature}
                onChange={e => changeRelief(e.target.value)}
              >
                <option value="">
                  {newCaseForm.caseNature ? 'Select Relief Sought' : 'Select case nature first'}
                </option>
                {reliefs.map(r => <option key={r} value={r}>{r}</option>)}
              </Dropdown>
            </div>
            <div className="form-grid-full">
              <label className="form-label">Case Type</label>
              <Dropdown aria-label="Case Type"
                className="form-input"
                value={newCaseForm.caseType}
                disabled={caseTypes.length === 0}
                onChange={e => setNewCaseForm(f => ({ ...f, caseType: e.target.value }))}
              >
                <option value="">
                  {!newCaseForm.reliefSought
                    ? 'Select relief sought first'
                    : caseTypes.length === 0
                      ? 'Not applicable for this relief'
                      : 'Select Case Type'}
                </option>
                {caseTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </Dropdown>
            </div>
            {isPoliceChallan(newCaseForm.reliefSought) && (
              <ChallanDetails form={newCaseForm} setForm={setNewCaseForm} />
            )}
            {isNiAct138Complaint(newCaseForm.caseType) && (
              <ChequeDetails form={newCaseForm} setForm={setNewCaseForm} />
            )}
            {states.length > 1 && (
              <div>
                <label className="form-label">State</label>
                <StateSelect value={formState} states={states} onChange={changeState} />
              </div>
            )}
            <div>
              <label className="form-label">Court<Req /></label>
              <Dropdown className="form-input" value={newCaseForm.court} onChange={e => changeCourt(e.target.value)}>
                <option value="">Select Court</option>
                {stateCourts.length > 0 && (
                  <optgroup label="District Courts">
                    {stateCourts.map(c => <option key={c} value={c}>{c}</option>)}
                  </optgroup>
                )}
                {stateHighCourts.length > 0 && (
                  <optgroup label="High Courts">
                    {stateHighCourts.map(c => <option key={c} value={c}>{c}</option>)}
                  </optgroup>
                )}
              </Dropdown>
            </div>
            <div>
              <label className="form-label">
                District{hasNamedDistricts(newCaseForm.court) && <Req />}
              </label>
              <Dropdown
                className="form-input"
                value={newCaseForm.district}
                disabled={!hasNamedDistricts(newCaseForm.court)}
                onChange={e => setNewCaseForm(f => ({ ...f, district: e.target.value, courtNo: '', building: '', floor: '' }))}
              >
                {!hasNamedDistricts(newCaseForm.court) && (
                  <option value={newCaseForm.district || ''}>
                    {!newCaseForm.court
                      ? 'Select a court first'
                      : isHighCourt(newCaseForm.court)
                        ? 'Not applicable'
                        : 'No district — filed at ' + newCaseForm.court}
                  </option>
                )}
                {hasNamedDistricts(newCaseForm.court) &&
                  getDistricts(newCaseForm.court).map(d => <option key={d} value={d}>{d}</option>)}
              </Dropdown>
            </div>
            <div>
              <label className="form-label">Court No. / Judge</label>
              <Dropdown
                className="form-input"
                value={roomKey(newCaseForm.building, newCaseForm.floor, newCaseForm.courtNo)}
                disabled={!newCaseForm.court}
                onChange={e => {
                  const [building = '', floor = '', courtNo = ''] = e.target.value.split(KEY_SEP)
                  setNewCaseForm(f => ({ ...f, courtNo, building, floor }))
                }}
              >
                <option value={roomKey('', '', '')}>{newCaseForm.court ? (judgesLoading ? 'Loading court nos. and judges…' : 'Select Court No. / Judge') : 'Select a court first'}</option>
                {caseCourtNoGroups.flatMap(g => {
                  const opt = r => (
                    <option key={roomKey(g.building, r.floor, r.courtNo)} value={roomKey(g.building, r.floor, r.courtNo)}>
                      {roomLabel(g, r)}
                    </option>
                  )
                  if (!g.building) return g.rooms.map(opt)
                  const floors = [...new Set(g.rooms.map(r => r.floor))]
                  return floors.map(f => (
                    <optgroup key={`${g.building}|${f}`} label={buildingWithFloor(g.building, f)}>
                      {g.rooms.filter(r => r.floor === f).map(opt)}
                    </optgroup>
                  ))
                })}
              </Dropdown>
            </div>
            <div>
              <label className="form-label">Case Number{!juvenileBoard && <Req />}</label>
              <input className="form-input" placeholder="e.g. W.P.(C) 1234/2024"
                value={newCaseForm.caseNo} onChange={e => setNewCaseForm(f => ({ ...f, caseNo: e.target.value }))} />
            </div>
            {juvenileBoard ? (
              <div>
                <label className="form-label">CNR Number</label>
                <p className="case-parties__hint">
                  Not needed for a Juvenile Justice Board. The cause list number and orders are not fetched from eCourts for this case.
                </p>
              </div>
            ) : (
              <div>
                <label className="form-label">CNR Number<Req /></label>
                <input className="form-input" placeholder="e.g. DLHC010012342024"
                  readOnly={!isEditing && newCaseForm.addMode === 'CNR'}
                  value={newCaseForm.cnrNo} onChange={e => setNewCaseForm(f => ({ ...f, cnrNo: e.target.value }))} />
              </div>
            )}
            <div>
              <label className="form-label">Filing Date</label>
              <ClearableDateInput aria-label="Filing Date" className="form-input"
                value={newCaseForm.filingDate} onChange={e => setNewCaseForm(f => ({ ...f, filingDate: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Registration Date</label>
              <ClearableDateInput aria-label="Registration Date" className="form-input"
                value={newCaseForm.registrationDate} onChange={e => setNewCaseForm(f => ({ ...f, registrationDate: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">First Hearing Date</label>
              <ClearableDateInput aria-label="First Hearing Date" className="form-input"
                value={newCaseForm.firstHearingDate} onChange={e => setNewCaseForm(f => ({ ...f, firstHearingDate: e.target.value }))} />
            </div>
            <div>
              <label className="form-label">Case Stage</label>
              <input aria-label="Case Stage" className="form-input" placeholder="e.g. Arguments" maxLength={255}
                value={newCaseForm.caseStage} onChange={e => setNewCaseForm(f => ({ ...f, caseStage: e.target.value }))} />
            </div>
            <div className="form-grid-full">
              <label className="form-label">Acts &amp; Sections</label>
              <input className="form-input" placeholder="e.g. Negotiable Instruments Act - Section 138"
                maxLength={isPoliceChallan(newCaseForm.reliefSought) ? 255 : 1000}
                value={newCaseForm.actsSections}
                onChange={e => setNewCaseForm(f => ({
                  ...f,
                  actsSections: e.target.value,
                  ...(isPoliceChallan(f.reliefSought) ? { firSection: e.target.value.slice(0, 1000) } : {}),
                }))} />
            </div>
            {(newCaseForm.status === 'Decided' || newCaseForm.decisionDate || newCaseForm.disposalNature) && (
              <>
                <div>
                  <label className="form-label">Decision Date</label>
                  <ClearableDateInput aria-label="Decision Date" className="form-input"
                    value={newCaseForm.decisionDate} onChange={e => setNewCaseForm(f => ({ ...f, decisionDate: e.target.value }))} />
                </div>
                <div>
                  <label className="form-label">Nature of Disposal</label>
                  <input aria-label="Nature of Disposal" className="form-input" placeholder="As eCourts gives it" maxLength={255}
                    value={newCaseForm.disposalNature} onChange={e => setNewCaseForm(f => ({ ...f, disposalNature: e.target.value }))} />
                  <div className="outcome-picks" role="group" aria-label="Common outcomes">
                    {DISPOSAL_OUTCOMES.map(value => (
                      <button key={value} type="button"
                        className={`case-filter-btn${newCaseForm.disposalNature === value ? ' case-filter-btn--active' : ''}`}
                        aria-pressed={newCaseForm.disposalNature === value}
                        onClick={() => setNewCaseForm(f => ({ ...f, disposalNature: value }))}>
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <PartiesSection />

            <FileNumberField form={newCaseForm} setForm={setNewCaseForm} />
            {!isEditing && (
              <div>
                <label className="form-label">Next Hearing</label>
                <HearingDateInput
                  value={newCaseForm.nextHearing}
                  onChange={v => setNewCaseForm(f => ({ ...f, nextHearing: v }))} />
              </div>
            )}
            <div className="form-grid-full">
              <label className="form-label">Description</label>
              <textarea aria-label="Description" className="form-input" rows={3} style={{ resize: 'none' }} placeholder="Brief description of the case…"
                value={newCaseForm.description} onChange={e => setNewCaseForm(f => ({ ...f, description: e.target.value }))} />
            </div>
          </div>

          {!isAssociate && (
            <CaseFeeSection
              corporatePanel={hasCorporatePanelClient(caseClients)}
              hasClient={caseClients.length > 0}
              hideHearingFees={!isEditing}
            />
          )}

          <div className="form-actions">
            <button type="button" className="btn-outline" onClick={closeModal}>Cancel</button>
            <button type="button" className="btn-gold" onClick={handleSaveCase}>
              {isEditing ? 'Save Changes' : 'Add Case'}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
    {dialog}
    </>
  )
}