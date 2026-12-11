import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { MEDIATION_OUTCOMES } from '../../constants/data'
import { confirmDialog } from '../../utils/confirmDialog'
import { getErrorMessage } from '../../utils/errorMessages'
import { formatDate, formatDisplayDate } from '../../utils/dateUtils'
import useOverlayClose from '../../hooks/useOverlayClose'
import ClearableDateInput from '../common/ClearableDateInput'
import Icon from '../common/Icon'
import ModalPortal from '../common/ModalPortal'
import Req from '../common/Req'
import { docIcon, statusSlug } from '../misc/miscUtils'
import { CasePick } from './AddMediationModal'
import { formatDateTime, isDateReached, isMediationDisposed, validateUpdate } from './mediationUtils'

const emptyUpdate = mediation => ({
  mediatorName: mediation.mediatorName || '',
  nextDate: '',
  nextTime: '',
  note: '',
})

function DocRow({ doc, disabled, onView, onDownload, onDelete }) {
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
        <button type="button" className="btn-outline btn-outline--danger" onClick={onDelete} disabled={disabled}><Icon name="trash" /> Delete</button>
      </div>
    </div>
  )
}

function HearingRow({ hearing: h, upcoming, disabled, onSave, onDelete }) {
  const [draft, setDraft] = useState(null)
  const setField = patch => setDraft(d => ({ ...d, ...patch }))

  function startEdit() {
    setDraft({ date: h.date, time: h.time || '', mediatorName: h.mediatorName || '', note: h.note || '' })
  }

  async function save() {
    if (await onSave(h, draft)) setDraft(null)
  }

  if (draft) {
    return (
      <div className="mediation-hearing mediation-hearing--editing">
        <div className="misc-grid">
          <div>
            <label className="form-label">Date<Req /></label>
            <ClearableDateInput value={draft.date} onChange={e => setField({ date: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Time<Req /></label>
            <input className="form-input" type="time" value={draft.time} onChange={e => setField({ time: e.target.value })} />
          </div>
          <div className="misc-grid__wide">
            <label className="form-label">Mediator name</label>
            <input aria-label="Mediator name" className="form-input" maxLength={255} autoComplete="off" value={draft.mediatorName} onChange={e => setField({ mediatorName: e.target.value })} />
          </div>
          <div className="misc-grid__wide">
            <label className="form-label">Note</label>
            <textarea aria-label="Note" className="form-input" rows={3} maxLength={2000} value={draft.note} onChange={e => setField({ note: e.target.value })} />
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="btn-outline" onClick={() => setDraft(null)} disabled={disabled}>Cancel</button>
          <button type="button" className="btn-gold" onClick={save} disabled={disabled || !draft.date || !draft.time}>Save</button>
        </div>
      </div>
    )
  }

  return (
    <div className="mediation-hearing">
      <div className="mediation-hearing__head">
        <p className="mediation-hearing__when">{formatDateTime(h.date, h.time)}</p>
        {upcoming && <span className="misc-status">Upcoming</span>}
        <div className="mediation-hearing__actions">
          <button type="button" className="btn-outline btn-outline--sm" onClick={startEdit} disabled={disabled} aria-label="Edit the hearing" title="Edit the hearing"><Icon name="edit" /></button>
          <button type="button" className="btn-outline btn-outline--sm btn-outline--danger" onClick={() => onDelete(h)} disabled={disabled} aria-label="Delete the hearing" title="Delete the hearing"><Icon name="trash" /></button>
        </div>
      </div>
      {h.mediatorName && <p className="mediation-hearing__line"><span className="mediation-hearing__label">Mediator</span>{h.mediatorName}</p>}
      {h.note && <p className="mediation-hearing__note">{h.note}</p>}
    </div>
  )
}

export default function MediationDetailModal({ mediation: m, onChange, onDeleted, onClose }) {
  const { addToast, cases, handleViewDocument, handleDownloadDocument } = useApp()
  const overlayHandlers = useOverlayClose(onClose)

  const [busy, setBusy] = useState('')
  const [editDraft, setEditDraft] = useState(null)
  const [update, setUpdate] = useState(null)
  const [disposing, setDisposing] = useState(false)
  const [outcome, setOutcome] = useState('')
  const [disposedOn, setDisposedOn] = useState(formatDate(new Date()))
  const [files, setFiles] = useState([])

  const disposed = isMediationDisposed(m)
  const today = formatDate(new Date())
  const dateReached = isDateReached(m.hearingDate, today)
  const hasHeld = !!m.hearingDate
  const documents = m.documents || []
  const hearings = m.hearings || []
  const caseMeta = [m.caseNo, m.clientName, [m.court, m.district].filter(Boolean).join(', ')].filter(Boolean).join(' • ')

  async function run(label, fn, failure) {
    setBusy(label)
    try {
      const updated = await fn()
      if (updated) onChange?.(updated)
      return updated
    } catch (e) {
      addToast(getErrorMessage(e, failure), 'error')
      return null
    } finally {
      setBusy('')
    }
  }

  async function uploadAll(list) {
    setBusy('upload')
    let latest = null
    let failed = 0
    for (const file of list) {
      try {
        latest = await api.mediations.uploadDoc(m.id, file)
      } catch (e) {
        failed += 1
      }
    }
    if (latest) onChange?.(latest)
    setBusy('')
    return { latest, failed }
  }

  async function saveEdit() {
    if (!editDraft.title.trim()) { addToast('Enter the mediation title', 'error'); return }
    const updated = await run('edit', () => api.mediations.update(m.id, { title: editDraft.title.trim(), caseId: editDraft.caseId }), 'Could not save the changes')
    if (updated) {
      setEditDraft(null)
      addToast('Mediation updated')
    }
  }

  async function saveUpdate() {
    const issue = validateUpdate({ hasHeld, ...update }, m.hearingDate)
    if (issue) { addToast(issue, 'error'); return }

    const updated = await run('update', () => api.mediations.proceed(m.id, {
      mediatorName: hasHeld ? update.mediatorName.trim() : null,
      nextDate: update.nextDate || null,
      nextTime: update.nextTime || null,
      note: hasHeld ? update.note.trim() : null,
    }), 'Could not save the update')
    if (updated) {
      setUpdate(null)
      addToast('Mediation updated')
    }
  }

  async function saveHearing(h, draft) {
    const updated = await run('hearing', () => api.mediations.updateHearing(m.id, h.id, {
      date: draft.date,
      time: draft.time,
      mediatorName: draft.mediatorName.trim(),
      note: draft.note.trim(),
    }), 'Could not update the hearing')
    if (updated) addToast('Hearing updated')
    return !!updated
  }

  async function removeHearing(h) {
    const upcomingNote = !disposed && h.date === m.hearingDate ? ' It is the next mediation date, so the mediation will have no next date.' : ''
    const ok = await confirmDialog({ message: `Delete the hearing on ${formatDisplayDate(h.date)}?${upcomingNote}`, confirmLabel: 'Delete' })
    if (!ok) return
    const updated = await run('hearing', () => api.mediations.removeHearing(m.id, h.id), 'Could not delete the hearing')
    if (updated) addToast('Hearing deleted')
  }

  function pickDisposeFiles(e) {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    if (picked.length) setFiles(prev => [...prev, ...picked])
  }

  function cancelDispose() {
    setDisposing(false)
    setOutcome('')
    setFiles([])
  }

  async function confirmDispose() {
    if (!outcome) { addToast('Choose whether the mediation was settled or failed', 'error'); return }

    const updated = await run('dispose', () => api.mediations.dispose(m.id, outcome, disposedOn), 'Could not mark the mediation as disposed off')
    if (!updated) return

    const chosen = outcome.toLowerCase()
    const pending = files
    cancelDispose()

    if (!pending.length) {
      addToast(`Mediation ${chosen}`)
      return
    }

    const { failed } = await uploadAll(pending)
    addToast(
      failed ? `Mediation ${chosen}, but ${failed} document${failed === 1 ? '' : 's'} could not be uploaded. Add ${failed === 1 ? 'it' : 'them'} again from here.` : `Mediation ${chosen} and documents saved`,
      failed ? 'error' : undefined,
    )
  }

  async function reopen() {
    if (!(await confirmDialog({ message: 'Take this mediation back to pending?', confirmLabel: 'Reopen' }))) return
    const updated = await run('reopen', () => api.mediations.reopen(m.id), 'Could not reopen the mediation')
    if (updated) addToast('Mediation is pending again')
  }

  async function uploadDocuments(e) {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    if (!picked.length || busy) return
    const { latest, failed } = await uploadAll(picked)
    if (failed) addToast(`${failed} document${failed === 1 ? '' : 's'} could not be uploaded`, 'error')
    else if (latest) addToast(picked.length === 1 ? 'Document uploaded' : 'Documents uploaded')
  }

  async function removeDoc(doc) {
    if (!(await confirmDialog(`Delete document "${doc.name}"?`))) return
    const updated = await run('remove', () => api.mediations.removeDoc(m.id, doc.id), 'Could not delete the document')
    if (updated) addToast('Document deleted')
  }

  async function removeMediation() {
    const ok = await confirmDialog(`Delete the mediation "${m.title}"? Its hearings and documents are deleted too. The case stays.`)
    if (!ok) return
    setBusy('delete')
    try {
      await api.mediations.remove(m.id)
      onDeleted(m.id)
      addToast('Mediation deleted')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not delete the mediation'), 'error')
      setBusy('')
    }
  }

  return (
    <ModalPortal>
      <div className="overlay" {...overlayHandlers}>
        <div className="modal misc-modal misc-modal--wide" onClick={e => e.stopPropagation()}>

          <div className="modal__header">
            <h2 className="modal__title">{m.title}</h2>
            <button type="button" aria-label="Close" title="Close" className="btn-icon" onClick={onClose}><Icon name="close" /></button>
          </div>

          <div className="misc-casebox">
            <p className="misc-casebox__title">{m.caseTitle || 'Not linked to a case'}</p>
            {caseMeta && <p className="misc-casebox__meta">{caseMeta}</p>}
            <span className={`misc-status misc-status--${statusSlug(m.status)}`}>{m.status}</span>
            {disposed && m.disposalOutcome && (
              <span className={`misc-status misc-status--${statusSlug(m.disposalOutcome)}`}> {m.disposalOutcome}</span>
            )}
            {disposed && m.disposedOn && <span className="doc-group__meta misc-casebox__date">Disposed off on {formatDisplayDate(m.disposedOn)}</span>}
          </div>

          {!editDraft && (
            <>
              <div className="misc-details">
                <div><p className="misc-details__label">Title</p><p>{m.title}</p></div>
                <div><p className="misc-details__label">Case</p><p>{m.caseTitle || '—'}</p></div>
                <div><p className="misc-details__label">Next mediation</p><p>{!disposed && m.hearingDate ? formatDateTime(m.hearingDate, m.hearingTime) : '—'}</p></div>
                <div><p className="misc-details__label">Mediator</p><p>{m.mediatorName || '—'}</p></div>
              </div>
              <div className="mediation-toolbar">
                <button type="button" className="btn-outline btn-outline--sm" onClick={() => setEditDraft({ title: m.title, caseId: m.caseId ?? null })} disabled={!!busy}>
                  <Icon name="edit" /> Edit
                </button>
              </div>
            </>
          )}

          {editDraft && (
            <div className="mediation-form">
              <div>
                <label className="form-label">Title<Req /></label>
                <input className="form-input" maxLength={255} autoComplete="off" value={editDraft.title} onChange={e => setEditDraft(d => ({ ...d, title: e.target.value }))} />
              </div>
              <CasePick
                cases={cases}
                selectedId={editDraft.caseId}
                onSelect={caseId => setEditDraft(d => ({ ...d, caseId }))}
                onClear={() => setEditDraft(d => ({ ...d, caseId: null }))}
                emptyText="You have no cases yet."
              />
              <div className="form-actions">
                <button type="button" className="btn-outline" onClick={() => setEditDraft(null)} disabled={!!busy}>Cancel</button>
                <button type="button" className="btn-gold" onClick={saveEdit} disabled={!!busy}>{busy === 'edit' ? 'Saving…' : 'Save'}</button>
              </div>
            </div>
          )}

          {!disposed && (
            <div className="misc-section">
              {!dateReached && (
                <p className="doc-group__meta">
                  The mediator name, next date and note can be added once the mediation date has come ({formatDateTime(m.hearingDate, m.hearingTime)}).
                </p>
              )}

              {dateReached && !update && (
                <button type="button" className="btn-gold" onClick={() => setUpdate(emptyUpdate(m))}>
                  {hasHeld ? 'Update after hearing' : 'Set next date'}
                </button>
              )}

              {dateReached && update && (
                <div className="misc-dispose">
                  <p className="misc-docblock__title">{hasHeld ? `Mediation on ${formatDateTime(m.hearingDate, m.hearingTime)}` : 'Next mediation'}</p>
                  <div className="misc-grid">
                    {hasHeld && (
                      <div className="misc-grid__wide">
                        <label className="form-label">Mediator name</label>
                        <input aria-label="Mediator name" className="form-input" maxLength={255} autoComplete="off" value={update.mediatorName} onChange={e => setUpdate(u => ({ ...u, mediatorName: e.target.value }))} />
                      </div>
                    )}
                    <div>
                      <label className="form-label">Next date</label>
                      <ClearableDateInput aria-label="Next date" value={update.nextDate} onChange={e => setUpdate(u => ({ ...u, nextDate: e.target.value }))} />
                    </div>
                    <div>
                      <label className="form-label">Next time</label>
                      <input aria-label="Next time" className="form-input" type="time" value={update.nextTime} onChange={e => setUpdate(u => ({ ...u, nextTime: e.target.value }))} />
                    </div>
                    {hasHeld && (
                      <div className="misc-grid__wide">
                        <label className="form-label">Note</label>
                        <textarea aria-label="Note" className="form-input" rows={3} maxLength={2000} placeholder="What happened at this mediation…" value={update.note} onChange={e => setUpdate(u => ({ ...u, note: e.target.value }))} />
                      </div>
                    )}
                  </div>
                  <div className="form-actions">
                    <button type="button" className="btn-outline" onClick={() => setUpdate(null)} disabled={!!busy}>Cancel</button>
                    <button type="button" className="btn-gold" onClick={saveUpdate} disabled={!!busy}>{busy === 'update' ? 'Saving…' : 'Save'}</button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="misc-section">
            {!disposed && !disposing && (
              <button type="button" className="btn-outline" onClick={() => setDisposing(true)} disabled={!!busy}>Mark as Disposed Off</button>
            )}

            {!disposed && disposing && (
              <div className="misc-dispose">
                <p className="misc-docblock__title">Dispose off this mediation</p>
                <div>
                  <label className="form-label">Was the mediation settled or did it fail?<Req /></label>
                  <div className="misc-outcome" role="radiogroup" aria-label="Outcome">
                    {MEDIATION_OUTCOMES.map(o => (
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
                    <ClearableDateInput aria-label="Disposed off on" value={disposedOn} onChange={e => setDisposedOn(e.target.value)} />
                  </div>
                  <div>
                    <label className="form-label">Documents (optional)</label>
                    <div className="misc-file">
                      <input type="file" id="mediation-dispose-files" className="u-hidden" multiple onChange={pickDisposeFiles} />
                      <label htmlFor="mediation-dispose-files" className="btn-outline"><Icon name="folder" /> {files.length ? 'Add more' : 'Choose documents'}</label>
                    </div>
                  </div>
                </div>
                {files.length > 0 && (
                  <div className="mediation-files">
                    {files.map((file, i) => (
                      <span key={`${file.name}-${i}`} className="misc-file__name">
                        {file.name}
                        <button type="button" className="misc-file__remove" aria-label="Remove file" onClick={() => setFiles(prev => prev.filter((_, n) => n !== i))}><Icon name="close" /></button>
                      </span>
                    ))}
                  </div>
                )}
                <p className="misc-dispose__hint">Documents can also be added later from this window.</p>
                <div className="form-actions">
                  <button type="button" className="btn-outline" onClick={cancelDispose} disabled={!!busy}>Cancel</button>
                  <button type="button" className="btn-gold" onClick={confirmDispose} disabled={!!busy || !outcome}>
                    {busy === 'dispose' || busy === 'upload' ? 'Saving…' : 'Dispose Off'}
                  </button>
                </div>
              </div>
            )}

            {disposed && (
              <div className="misc-reopen">
                <button type="button" className="btn-outline btn-outline--sm" onClick={reopen} disabled={!!busy}>Reopen (back to pending)</button>
              </div>
            )}
          </div>

          <div className="misc-docblock">
            <div className="misc-docblock__head">
              <div>
                <p className="misc-docblock__title">Hearing history{hearings.length > 0 ? ` (${hearings.length})` : ''}</p>
                <p className="doc-group__meta">Every date of this mediation with its mediator and note.</p>
              </div>
            </div>
            {hearings.length === 0 && <p className="doc-group__evidence-empty"><Icon name="inbox" /> No hearings yet.</p>}
            <div className="mediation-hearings">
              {hearings.map(h => (
                <HearingRow
                  key={h.id}
                  hearing={h}
                  upcoming={!disposed && h.date === m.hearingDate}
                  disabled={!!busy}
                  onSave={saveHearing}
                  onDelete={removeHearing}
                />
              ))}
            </div>
          </div>

          <div className="misc-docblock">
            <div className="misc-docblock__head">
              <div>
                <p className="misc-docblock__title">Documents{documents.length > 0 ? ` (${documents.length})` : ''}</p>
                <p className="doc-group__meta">Settlement agreement, failure report or any other paper of the mediation.</p>
              </div>
              <input type="file" id="mediation-documents" className="u-hidden" multiple onChange={uploadDocuments} />
              <label htmlFor="mediation-documents" className="btn-outline btn-outline--sm"><Icon name="folder" /> {busy === 'upload' ? 'Uploading…' : 'Add documents'}</label>
            </div>
            {documents.length === 0 && <p className="doc-group__evidence-empty"><Icon name="inbox" /> No documents uploaded yet.</p>}
            {documents.map(d => (
              <DocRow
                key={d.id}
                doc={d}
                disabled={!!busy}
                onView={() => handleViewDocument(d)}
                onDownload={() => handleDownloadDocument(d)}
                onDelete={() => removeDoc(d)}
              />
            ))}
          </div>

          <div className="form-actions misc-footer">
            <button type="button" className="btn-outline btn-outline--danger" onClick={removeMediation} disabled={!!busy}>
              <Icon name="trash" /> Delete mediation
            </button>
            <button type="button" className="btn-outline" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
