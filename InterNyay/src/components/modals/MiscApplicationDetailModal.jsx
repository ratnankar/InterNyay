import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { MISC_OUTCOMES, MISC_TYPE_MANUAL } from '../../constants/data'
import { confirmDialog } from '../../utils/confirmDialog'
import { getErrorMessage } from '../../utils/errorMessages'
import { formatDate, formatDisplayDate } from '../../utils/dateUtils'
import {
  APPLICATION_CHOICES, docIcon, isDisposed, isValidCnr, resolveApplicationType, splitApplicationType, statusSlug,
} from '../misc/miscUtils'
import { useCourts, getDistricts, getCourtNosByBuilding, buildingWithFloor, hasNamedDistricts, isHighCourt } from '../../constants/courts'
import { judgesForRoom } from '../../utils/courtMatch'
import useOverlayClose from '../../hooks/useOverlayClose'
import Dropdown from '../common/Dropdown'
import Icon from '../common/Icon'
import ShareButton from '../common/ShareButton'
import { miscShareFields } from '../../utils/shareText'
import Req from '../common/Req'
import ModalPortal from '../common/ModalPortal'
import MiscHearingPanel from '../misc/MiscHearingPanel'
import ClearableDateInput from '../common/ClearableDateInput'
import SearchPick from '../misc/SearchPick'

// A court no. in the dropdown is identified by building, floor and number, because the same number can be used in several buildings
const KEY_SEP = '\u0001'
const roomKey = (building, floor, courtNo) => [building || '', floor || '', courtNo || ''].join(KEY_SEP)

// One document of the application with its Open, Download and Delete buttons
function DocRow({ doc, onView, onDownload, onDelete }) {
  return (
    <div className="doc-row">
      <div className="doc-row__icon"><Icon name={docIcon(doc.fileName || doc.name)} /></div>
      <div className="doc-row__body">
        <p className="doc-row__name">{doc.name}</p>
        <p className="doc-row__meta">
          {doc.size}
          {' • '}
          <span className="u-nowrap">Uploaded {doc.date ? String(doc.date).slice(0, 10) : 'Unknown date'}</span>
        </p>
      </div>
      <div className="doc-row__actions">
        <button type="button" className="btn-outline" onClick={onView} title="Open in this tab"><Icon name="eye" /> Open</button>
        <button type="button" className="btn-outline" onClick={onDownload}><Icon name="download" /> Download</button>
        <button type="button" className="btn-outline btn-outline--danger" onClick={onDelete}><Icon name="trash" /> Delete</button>
      </div>
    </div>
  )
}

// A titled block of documents with an upload button; `children` are the rows
// collapsible: the block starts closed and its title opens it (the upload button stays in view); count is shown in the title
function DocBlock({ title, hint, empty, uploadLabel, onPick, multiple = false, disabled = false, busy, children, hasRows, collapsible = false, count = 0 }) {
  const input = useRef(null)
  const [open, setOpen] = useState(!collapsible)
  return (
    <div className="misc-docblock">
      <div className="misc-docblock__head">
        {collapsible ? (
          <button type="button" className="hearing-history__toggle" aria-expanded={open} onClick={() => setOpen(v => !v)}>
            <span className={`hearing-history__caret${open ? ' hearing-history__caret--open' : ''}`}>▸</span>
            {title}{count > 0 ? ` (${count})` : ''}
          </button>
        ) : (
          <div>
            <p className="misc-docblock__title">{title}</p>
            {hint && <p className="doc-group__meta">{hint}</p>}
          </div>
        )}
        {!disabled && (
          <>
            <input ref={input} type="file" className="u-hidden" multiple={multiple}
              onChange={e => { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) onPick(files) }} />
            <button type="button" className="btn-outline btn-outline--sm" disabled={busy} onClick={() => input.current?.click()}>
              <Icon name="folder" /> {busy ? 'Uploading…' : uploadLabel}
            </button>
          </>
        )}
      </div>
      {open && (hasRows ? children : <p className="doc-group__evidence-empty"><Icon name="inbox" /> {empty}</p>)}
    </div>
  )
}

// Window for one application: its case, details, status, order (only while disposing off and once disposed off) and documents
export default function MiscApplicationDetailModal({ app, onChange, onDeleted, onClose }) {
  const { addToast, bumpHearings, handleViewDocument, handleDownloadDocument, cases, clients, setCases } = useApp()
  const { courtNames, highCourts } = useCourts()
  const overlayHandlers = useOverlayClose(onClose)

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(null)
  const [busy, setBusy] = useState('')
  const [disposing, setDisposing] = useState(false)
  const [disposedOn, setDisposedOn] = useState(formatDate(new Date()))
  // Allowed, Disallowed or Withdrawn, chosen when the application is disposed off
  const [outcome, setOutcome] = useState('')
  const [orderFile, setOrderFile] = useState(null)
  const [linkOpen, setLinkOpen] = useState(false)

  const disposed = isDisposed(app)

  // Court rooms (with the judge sitting in each) of the court and district being edited, for the Court No. / Judge field
  const [courtNumbers, setCourtNumbers] = useState([])
  const [judgesLoading, setJudgesLoading] = useState(false)
  const roomCourt = editing ? draft?.court : ''
  const roomDistrict = editing ? draft?.district : ''
  useEffect(() => {
    if (!roomCourt || (hasNamedDistricts(roomCourt) && !roomDistrict)) {
      setCourtNumbers([])
      setJudgesLoading(false)
      return undefined
    }
    let alive = true
    setJudgesLoading(true)
    api.judgesList.courtNumbers({ court: roomCourt, district: roomDistrict })
      .then(rows => { if (alive) setCourtNumbers(Array.isArray(rows) ? rows : []) })
      .catch(() => { if (alive) setCourtNumbers([]) })
      .finally(() => { if (alive) setJudgesLoading(false) })
    return () => { alive = false }
  }, [roomCourt, roomDistrict])

  const courtNoGroups = useMemo(() => getCourtNosByBuilding(roomCourt, roomDistrict), [roomCourt, roomDistrict, courtNumbers])

  // "Court No." and the number, then the judge(s) sitting in that room
  function roomLabel(g, r) {
    const names = [...new Set(
      judgesForRoom(courtNumbers, { courtNo: r.courtNo, building: g.building, floor: r.floor })
        .map(j => (j.judgeName || '').trim())
        .filter(Boolean)
    )]
    return names.length ? `Court No. ${r.courtNo} — ${names.join(' / ')}` : `Court No. ${r.courtNo}`
  }

  // Runs one request: shows what is happening, hands the answer to the page, and reports a failure
  async function run(label, fn, failure) {
    setBusy(label)
    try {
      const updated = await fn()
      onChange(updated)
      return updated
    } catch (e) {
      addToast(getErrorMessage(e, failure), 'error')
      return null
    } finally {
      setBusy('')
    }
  }

  // Cases to move an application to: the open ones first, then the others
  const caseChoices = useMemo(() => {
    const isOpen = c => !['Decided', 'Withdrawn'].includes(c.status)
    return [...cases].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)))
  }, [cases])

  // An application added with a new case edits that case's details; one filed in an existing case can be moved to another case
  const ownCase = !!app.caseCreatedHere
  const portal = !!app.portalSynced

  function startEdit() {
    const { choice, custom } = splitApplicationType(app.applicationType)
    setDraft({
      applicationChoice: choice,
      applicationCustom: custom,
      filingDate: app.filingDate || '',
      caseId: Number(app.caseId),
      clientId: app.clientId ? Number(app.clientId) : null,
      caseTitle: app.caseTitle || '',
      caseNo: app.caseNo || '',
      cnrNo: app.cnrNo || '',
      court: app.court || '',
      district: app.district || '',
      courtNo: app.courtNo || '',
      building: app.building || '',
      floor: app.floor || '',
    })
    setEditing(true)
  }

  async function saveEdit() {
    const applicationType = resolveApplicationType(draft.applicationChoice, draft.applicationCustom)
    if (!applicationType) { addToast('Choose or type the application', 'error'); return }

    if (ownCase) {
      if (!draft.clientId) { addToast('Choose the client', 'error'); return }
      if (!draft.caseTitle.trim()) { addToast('Enter the case title', 'error'); return }
      // An application read from eCourts always has its CNR; for the others it is optional
      if (portal && !draft.cnrNo.trim()) { addToast('Enter the 16-character CNR number', 'error'); return }
      if (draft.cnrNo.trim() && !isValidCnr(draft.cnrNo)) { addToast('The CNR number must be 16 characters', 'error'); return }
      if (!draft.court) { addToast('Choose the court', 'error'); return }
      if (hasNamedDistricts(draft.court) && !draft.district) { addToast('Choose the district', 'error'); return }
    } else if (!draft.caseId) {
      addToast('Choose the case the application is filed in', 'error'); return
    }

    const updated = await run('save', () => api.miscApplications.update(app.id, {
      applicationType,
      filingDate: draft.filingDate || null,
      // The hearing date has its own Update button, so it is sent back as it is
      hearingDate: app.hearingDate || null,
      ...(ownCase
        ? {
            caseTitle: draft.caseTitle.trim(),
            // Empty clears them: the case number and CNR are optional
            caseNo: draft.caseNo.trim(),
            cnrNo: draft.cnrNo.trim(),
            clientId: draft.clientId,
            court: draft.court,
            district: draft.district,
            // Empty clears the court room
            courtNo: draft.courtNo || '',
            building: draft.building || '',
            floor: draft.floor || '',
          }
        : { caseId: draft.caseId }),
    }), 'Could not save the changes')

    if (updated) {
      setEditing(false)
      if (ownCase) await refreshCase(updated)
      // Hearing lists show the case, so they are read again when the case changed
      if (Number(updated.caseId) !== Number(app.caseId) || ownCase) bumpHearings(updated.caseId)
      addToast('Application updated')
      // A CNR added later makes the application read its hearing history from eCourts: fill it in right away
      // (also when the CNR of an application that already reads from eCourts was changed)
      const cnrOf = v => String(v || '').replace(/[\s-]/g, '').toUpperCase()
      if (ownCase && updated.portalSynced && (!portal || cnrOf(updated.cnrNo) !== cnrOf(app.cnrNo))) await refreshFromEcourts(updated)
    }
  }

  // Reads the next hearing date, hearing history and status from eCourts (asks for the CAPTCHA when it cannot be read by itself),
  // then loads the application again so the history shows
  async function refreshFromEcourts(updated) {
    setBusy('ecourts')
    try {
      const res = await api.cases.refreshHearing(updated.caseId)
      onChange(await api.miscApplications.get(updated.id))
      bumpHearings(updated.caseId)
      addToast(res?.message || 'Hearing history updated from eCourts')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not read the hearing history from eCourts, use Refresh in the hearing history to try again'), 'error')
    } finally {
      setBusy('')
    }
  }

  async function linkTo(caseId) {
    const updated = await run('link', () => api.miscApplications.linkCase(app.id, caseId), 'Could not link the application')
    if (!updated) return
    setLinkOpen(false)
    bumpHearings(caseId || app.linkedCaseId)
    addToast(caseId ? 'Linked to the case' : 'Link removed')
  }

  // Reads the case again after its details were edited here, so the case list shows the new details
  async function refreshCase(updated) {
    try {
      const res = await api.cases.list({ search: updated.caseNo || updated.caseTitle, size: 10 })
      const found = (Array.isArray(res) ? res : res?.content || []).find(c => Number(c.id) === Number(updated.caseId))
      if (found) {
        setCases(prev => prev.map(c => (Number(c.id) === Number(found.id) ? { ...found, documents: found.documents || c.documents || [] } : c)))
      }
    } catch { /* the case shows its new details the next time the app loads its data */ }
  }

  // Disposes the application off, then stores the order when one was chosen (the order is optional and can come later)
  async function confirmDispose() {
    if (!outcome) { addToast('Choose whether the application was allowed, disallowed or withdrawn', 'error'); return }

    const updated = await run('dispose', () => api.miscApplications.dispose(app.id, disposedOn, outcome), 'Could not mark the application as disposed off')
    if (!updated) return

    setDisposing(false)
    setOutcome('')
    if (orderFile) {
      const withOrder = await run('order', () => api.miscApplications.uploadDoc(app.id, orderFile, 'ORDER'),
        'Marked as disposed off, but the order could not be uploaded. Add it again from here.')
      if (withOrder) addToast(`Application ${outcome.toLowerCase()} and order saved`)
    } else {
      addToast(`Application ${outcome.toLowerCase()}`)
    }
    setOrderFile(null)
  }

  async function reopen() {
    if (!(await confirmDialog({ message: 'Take this application back to pending?', confirmLabel: 'Reopen' }))) return
    const updated = await run('reopen', () => api.miscApplications.reopen(app.id), 'Could not reopen the application')
    if (updated) addToast('Application is pending again')
  }

  async function upload(files, role, successText) {
    let latest = null
    for (const file of files) {
      latest = await run('upload-' + role, () => api.miscApplications.uploadDoc(app.id, file, role), 'Upload failed — document not saved') || latest
    }
    if (latest) addToast(successText)
  }

  async function removeDoc(doc) {
    if (!(await confirmDialog(`Delete document "${doc.name}"?`))) return
    const updated = await run('remove', () => api.miscApplications.removeDoc(app.id, doc.id), 'Could not delete the document')
    if (updated) addToast('Document deleted')
  }

  async function removeApplication() {
    const ok = await confirmDialog(`Delete the application "${app.applicationType}"? Its documents are deleted too. The case stays.`)
    if (!ok) return
    setBusy('delete')
    try {
      await api.miscApplications.remove(app.id)
      // Its hearing dates leave the calendar counts
      bumpHearings(app.caseId)
      onDeleted(app.id)
      addToast('Application deleted')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not delete the application'), 'error')
      setBusy('')
    }
  }

  const rowProps = doc => ({
    doc,
    onView: () => handleViewDocument(doc),
    onDownload: () => handleDownloadDocument(doc),
    onDelete: () => removeDoc(doc),
  })

  const orderBlock = (
    <DocBlock
      title="Order"
      hint="The court order passed on the application."
      empty="No order uploaded yet."
      uploadLabel={app.orderDocument ? 'Replace order' : 'Upload order'}
      busy={busy === 'upload-ORDER'}
      hasRows={!!app.orderDocument}
      onPick={files => upload(files.slice(0, 1), 'ORDER', 'Order uploaded')}
    >
      {app.orderDocument && <DocRow {...rowProps(app.orderDocument)} />}
    </DocBlock>
  )

  return (
    <ModalPortal>
      <div className="overlay" {...overlayHandlers}>
        <div className="modal misc-modal misc-modal--wide" onClick={e => e.stopPropagation()}>

          <div className="modal__header">
            <h2 className="modal__title">{app.applicationType}</h2>
            <button type="button" aria-label="Close" title="Close" className="btn-icon" onClick={onClose}><Icon name="close" /></button>
          </div>

          {/* The case the application is filed in */}
          <div className="misc-casebox">
            <p className="misc-casebox__title">{app.caseTitle}</p>
            <p className="misc-casebox__meta">
              {[app.caseNo, app.clientName, [app.court, app.district].filter(Boolean).join(', ')].filter(Boolean).join(' • ')}
            </p>
            <span className={`misc-status misc-status--${statusSlug(app.status)}`}>{app.status}</span>
            {disposed && app.disposalOutcome && (
              <span className={`misc-status misc-status--${statusSlug(app.disposalOutcome)}`}> {app.disposalOutcome}</span>
            )}
            {disposed && app.disposedOn && <span className="doc-group__meta misc-casebox__date">Disposed off on {formatDisplayDate(app.disposedOn)}</span>}
            <ShareButton title={app.caseTitle} getFields={() => miscShareFields(app)} />
          </div>

          {/* Details: read-only until Edit is pressed */}
          {!editing && (
            <div className="misc-details">
              <div><p className="misc-details__label">Application</p><p>{app.applicationType || '—'}</p></div>
              <div><p className="misc-details__label">Filing date</p><p>{app.filingDate ? formatDisplayDate(app.filingDate) : '—'}</p></div>
              <div><p className="misc-details__label">Case title</p><p>{app.caseTitle || '—'}</p></div>
              <div><p className="misc-details__label">Case number</p><p>{app.caseNo || '—'}</p></div>
              <div><p className="misc-details__label">CNR number</p><p>{app.cnrNo || '—'}</p></div>
              <div><p className="misc-details__label">Client</p><p>{app.clientName || '—'}</p></div>
              <div><p className="misc-details__label">Court</p><p>{app.court || '—'}</p></div>
              <div><p className="misc-details__label">District</p><p>{app.district || '—'}</p></div>
              <div>
                <p className="misc-details__label">Court No.</p>
                <p>{app.courtNo ? [`Court No. ${app.courtNo}`, app.building, app.floor].filter(Boolean).join(', ') : '—'}</p>
              </div>
              <div><p className="misc-details__label">Next hearing</p><p>{app.hearingDate ? formatDisplayDate(app.hearingDate) : '—'}</p></div>
              <div><p className="misc-details__label">Status</p><p>{[app.status, disposed && app.disposalOutcome].filter(Boolean).join(' — ') || '—'}</p></div>
              {disposed && app.disposedOn && (
                <div><p className="misc-details__label">Disposed off on</p><p>{formatDisplayDate(app.disposedOn)}</p></div>
              )}
              {portal && app.causeListNo != null && app.listingDate === app.hearingDate && (
                <div><p className="misc-details__label">Cause list no.</p><p>{app.causeListNo}</p></div>
              )}
              <div className="misc-details__action">
                <button type="button" className="btn-outline btn-outline--sm" onClick={startEdit}><Icon name="edit" /> Edit details</button>
              </div>
            </div>
          )}

          {(portal || ownCase) && !editing && (
            <div className="misc-link">
              <p className="misc-details__label">Linked case</p>
              {linkOpen ? (
                <>
                  <SearchPick
                    label="Case"
                    placeholder="Search by case title or number…"
                    items={caseChoices}
                    selectedId={null}
                    onSelect={c => linkTo(Number(c.id))}
                    onClear={() => {}}
                    matches={(c, q) => (c.title || '').toLowerCase().includes(q) || (c.caseNo || '').toLowerCase().includes(q)}
                    renderMain={c => c.title}
                    renderMeta={c => [c.caseNo, c.clientName].filter(Boolean).join(' • ')}
                    emptyText="You have no cases."
                  />
                  <div className="misc-link__actions">
                    <button type="button" className="btn-outline btn-outline--sm" onClick={() => setLinkOpen(false)} disabled={busy === 'link'}>Cancel</button>
                  </div>
                </>
              ) : app.linkedCaseId ? (
                <div className="misc-link__row">
                  <div className="misc-link__info">
                    <p className="misc-link__name">{app.linkedCaseTitle}</p>
                    <p className="misc-link__meta">{app.linkedCaseNo || '—'}</p>
                  </div>
                  <div className="misc-link__actions">
                    <button type="button" className="btn-outline btn-outline--sm" onClick={() => setLinkOpen(true)} disabled={busy === 'link'}>Replace</button>
                    <button type="button" className="btn-outline btn-outline--sm" onClick={() => linkTo(null)} disabled={busy === 'link'}>Unlink</button>
                  </div>
                </div>
              ) : (
                <div className="misc-link__row">
                  <p className="misc-link__meta">Not linked to a case yet.</p>
                  <div className="misc-link__actions">
                    <button type="button" className="btn-outline btn-outline--sm" onClick={() => setLinkOpen(true)}>Add case</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {editing && draft && (
            <div className="misc-details misc-details--edit">
              <div className="misc-grid__wide">
                <label className="form-label">Application</label>
                <Dropdown aria-label="Application" className="form-input" value={draft.applicationChoice}
                  onChange={e => setDraft(d => ({ ...d, applicationChoice: e.target.value }))}>
                  {APPLICATION_CHOICES.map(t => <option key={t} value={t}>{t}</option>)}
                </Dropdown>
              </div>
              {draft.applicationChoice === MISC_TYPE_MANUAL && (
                <div className="misc-grid__wide">
                  <label className="form-label">Application name</label>
                  <input aria-label="Application name" className="form-input" maxLength={255} value={draft.applicationCustom}
                    onChange={e => setDraft(d => ({ ...d, applicationCustom: e.target.value }))} />
                </div>
              )}
              <div>
                <label className="form-label">Filing date</label>
                <ClearableDateInput aria-label="Filing date" className="form-input"  value={draft.filingDate}
                  onChange={e => setDraft(d => ({ ...d, filingDate: e.target.value }))} />
              </div>

              {/* Filed in an existing case: the case can be changed */}
              {!ownCase && (
                <div className="misc-grid__wide">
                  <SearchPick
                    label="Case"
                    placeholder="Search by case title or number…"
                    items={caseChoices}
                    selectedId={draft.caseId}
                    onSelect={c => setDraft(d => ({ ...d, caseId: Number(c.id) }))}
                    onClear={() => setDraft(d => ({ ...d, caseId: null }))}
                    matches={(c, q) => (c.title || '').toLowerCase().includes(q) || (c.caseNo || '').toLowerCase().includes(q)}
                    renderMain={c => c.title}
                    renderMeta={c => [c.caseNo, c.clientName].filter(Boolean).join(' • ')}
                    emptyText="You have no cases."
                  />
                </div>
              )}

              {/* Added together with a new case: the details of that case can be edited */}
              {ownCase && (
                <>
                  <div className="misc-grid__wide">
                    <SearchPick
                      label="Client"
                      placeholder="Search client by name, email or phone…"
                      items={[...clients].sort((a, b) => Number(b.id) - Number(a.id))}
                      selectedId={draft.clientId}
                      onSelect={c => setDraft(d => ({ ...d, clientId: Number(c.id) }))}
                      onClear={() => setDraft(d => ({ ...d, clientId: null }))}
                      matches={(c, q) => [c.name, c.email, c.whatsappPhone, c.additionalPhone].some(v => String(v || '').toLowerCase().includes(q))}
                      renderMain={c => c.name}
                      renderMeta={c => c.email || c.whatsappPhone || 'No contact details'}
                      emptyText="No clients yet."
                    />
                  </div>
                  <div className="misc-grid__wide">
                    <label className="form-label">Case title<Req /></label>
                    <input className="form-input" maxLength={500} value={draft.caseTitle}
                      onChange={e => setDraft(d => ({ ...d, caseTitle: e.target.value }))} />
                  </div>
                  <div>
                    <label className="form-label">Case number</label>
                    <input aria-label="Case number" className="form-input" maxLength={255} placeholder="e.g. CC 1234/2026" value={draft.caseNo}
                      onChange={e => setDraft(d => ({ ...d, caseNo: e.target.value }))} />
                  </div>
                  <div>
                    <label className="form-label">CNR number{portal && <Req />}</label>
                    <input aria-label="16-character CNR" className="form-input" maxLength={24} placeholder="16-character CNR" value={draft.cnrNo}
                      onChange={e => setDraft(d => ({ ...d, cnrNo: e.target.value }))} />
                  </div>
                  <div>
                    <label className="form-label">Court<Req /></label>
                    <Dropdown className="form-input" value={draft.court}
                      onChange={e => {
                        const court = e.target.value
                        setDraft(d => ({ ...d, court, district: getDistricts(court)[0] || '', courtNo: '', building: '', floor: '' }))
                      }}>
                      <option value="">Select Court</option>
                      {courtNames.length > 0 && (
                        <optgroup label="District Courts">
                          {courtNames.map(c => <option key={c} value={c}>{c}</option>)}
                        </optgroup>
                      )}
                      {highCourts.length > 0 && (
                        <optgroup label="High Courts">
                          {highCourts.map(c => <option key={c} value={c}>{c}</option>)}
                        </optgroup>
                      )}
                    </Dropdown>
                  </div>
                  <div>
                    <label className="form-label">District{hasNamedDistricts(draft.court) && <Req />}</label>
                    <Dropdown className="form-input" value={draft.district}
                      disabled={!hasNamedDistricts(draft.court)}
                      onChange={e => setDraft(d => ({ ...d, district: e.target.value, courtNo: '', building: '', floor: '' }))}>
                      {!hasNamedDistricts(draft.court) && (
                        <option value={draft.district || ''}>
                          {!draft.court ? 'Select a court first' : isHighCourt(draft.court) ? 'Not applicable' : 'No district'}
                        </option>
                      )}
                      {hasNamedDistricts(draft.court) && getDistricts(draft.court).map(d => <option key={d} value={d}>{d}</option>)}
                    </Dropdown>
                  </div>
                  <div className="misc-grid__wide">
                    <label className="form-label">Court No. / Judge</label>
                    {/* Court rooms come from the court table for the chosen court and district; each shows the judge sitting there */}
                    <Dropdown className="form-input"
                      value={roomKey(draft.building, draft.floor, draft.courtNo)}
                      disabled={!draft.court}
                      onChange={e => {
                        const [building = '', floor = '', courtNo = ''] = e.target.value.split(KEY_SEP)
                        setDraft(d => ({ ...d, courtNo, building, floor }))
                      }}>
                      <option value={roomKey('', '', '')}>{draft.court ? (judgesLoading ? 'Loading court nos. and judges…' : 'Select Court No. / Judge') : 'Select a court first'}</option>
                      {/* A court no. the case already holds that is not in the table stays selectable so it is not lost */}
                      {draft.courtNo && !courtNoGroups.some(g => g.rooms.some(r => roomKey(g.building, r.floor, r.courtNo) === roomKey(draft.building, draft.floor, draft.courtNo))) && (
                        <option value={roomKey(draft.building, draft.floor, draft.courtNo)}>Court No. {draft.courtNo}</option>
                      )}
                      {courtNoGroups.flatMap(g => {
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
                </>
              )}
              <div className="misc-grid__wide form-actions">
                <button type="button" className="btn-outline" onClick={() => setEditing(false)} disabled={busy === 'save'}>Cancel</button>
                <button type="button" className="btn-gold" onClick={saveEdit} disabled={busy === 'save'}>{busy === 'save' ? 'Saving…' : 'Save changes'}</button>
              </div>
            </div>
          )}

          {/* Status: pending applications can be disposed off, and the order is added then */}
          <div className="misc-section">
            {!disposed && !disposing && (
              <button type="button" className="btn-gold" onClick={() => setDisposing(true)}>Mark as Disposed Off</button>
            )}

            {!disposed && disposing && (
              <div className="misc-dispose">
                <p className="misc-docblock__title">Dispose off this application</p>
                <div>
                  <label className="form-label">How was the application disposed off?<Req /></label>
                  <div className="misc-outcome" role="radiogroup" aria-label="Outcome">
                    {MISC_OUTCOMES.map(o => (
                      <button key={o} type="button" role="radio" aria-checked={outcome === o}
                        className={outcome === o ? 'btn-gold' : 'btn-outline'} onClick={() => setOutcome(o)}>
                        {o}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="misc-grid">
                  <div>
                    <label className="form-label">Disposed off on</label>
                    <div className="misc-clearable">
                      <input className="form-input" type="date" value={disposedOn} onChange={e => setDisposedOn(e.target.value)} />
                      {disposedOn && (
                        <button type="button" className="misc-clearable__btn" aria-label="Clear the date" title="Clear the date"
                          onClick={() => setDisposedOn('')}><Icon name="close" /></button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="form-label">Order (optional)</label>
                    <div className="misc-file">
                      <input type="file" id="misc-order-file" className="u-hidden"
                        onChange={e => { setOrderFile(e.target.files?.[0] || null); e.target.value = '' }} />
                      <label htmlFor="misc-order-file" className="btn-outline"><Icon name="folder" /> {orderFile ? 'Change file' : 'Choose order'}</label>
                    </div>
                    {orderFile && <span className="misc-file__name">{orderFile.name}</span>}
                  </div>
                </div>
                <p className="misc-dispose__hint">The order can also be uploaded later from this window.</p>
                <div className="form-actions">
                  <button type="button" className="btn-outline" onClick={() => { setDisposing(false); setOrderFile(null); setOutcome('') }} disabled={!!busy}>Cancel</button>
                  <button type="button" className="btn-gold" onClick={confirmDispose} disabled={!!busy || !outcome}>
                    {busy === 'dispose' || busy === 'order' ? 'Saving…' : 'Dispose Off'}
                  </button>
                </div>
              </div>
            )}

            {/* Once disposed off, the order sits right under the status */}
            {disposed && orderBlock}

            {disposed && (
              <div className="misc-reopen"><button type="button" className="btn-outline btn-outline--sm" onClick={reopen} disabled={!!busy}>Reopen (back to pending)</button></div>
            )}
          </div>

          {/* Hearing history of this application, apart from the case's own: next hearing date, edit and delete live here */}
          <div className="misc-docblock">
            <MiscHearingPanel app={app} onChange={onChange} />
          </div>

          {/* Documents */}
          <DocBlock
            title="Application"
            hint="The application as filed in court."
            empty="No application file uploaded yet."
            uploadLabel={app.applicationDocument ? 'Replace file' : 'Upload application'}
            busy={busy === 'upload-APPLICATION'}
            hasRows={!!app.applicationDocument}
            onPick={files => upload(files.slice(0, 1), 'APPLICATION', 'Application uploaded')}
          >
            {app.applicationDocument && <DocRow {...rowProps(app.applicationDocument)} />}
          </DocBlock>

          <DocBlock
            title="Additional documents"
            collapsible
            count={app.additionalDocuments?.length || 0}
            empty="No additional documents."
            uploadLabel="Add documents"
            multiple
            busy={busy === 'upload-ADDITIONAL'}
            hasRows={app.additionalDocuments?.length > 0}
            onPick={files => upload(files, 'ADDITIONAL', files.length === 1 ? 'Document uploaded' : 'Documents uploaded')}
          >
            {(app.additionalDocuments || []).map(d => <DocRow key={d.id} {...rowProps(d)} />)}
          </DocBlock>

          <div className="form-actions misc-footer">
            <button type="button" className="btn-outline btn-outline--danger" onClick={removeApplication} disabled={!!busy}>
              <Icon name="trash" /> Delete application
            </button>
            <button type="button" className="btn-outline" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
