import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { MEDIATION_OUTCOMES } from '../../constants/data'
import { confirmDialog } from '../../utils/confirmDialog'
import { getErrorMessage } from '../../utils/errorMessages'
import { formatDate, formatDay, formatDisplayDate } from '../../utils/dateUtils'
import useOverlayClose from '../../hooks/useOverlayClose'
import ClearableDateInput from '../common/ClearableDateInput'
import Icon from '../common/Icon'
import ModalPortal from '../common/ModalPortal'
import Req from '../common/Req'
import { docIcon, statusSlug } from '../misc/miscUtils'
import { CasePick } from './AddMediationModal'
import { formatDateTime, isDateReached, isMediationDisposed, validateUpdate } from './mediationUtils'
import Chevron from '../common/Chevron'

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
          <span className="u-nowrap">{doc.date ? `Uploaded ${formatDay(doc.date)}` : 'Upload date unknown'}</span>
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

function HearingRow({ hearing: h, next, disabled, onSave, onDelete }) {
  const [draft, setDraft] = useState(null)
  const setField = patch => setDraft(d => ({ ...d, ...patch }))

  function startEdit() {
    setDraft({ date: h.date, time: h.time || '', mediatorName: h.mediatorName || '', note: h.note || '' })
  }

  async function save() {
    if (await onSave(h, draft)) setDraft(null)
  }

  return (
    <div className="hearing-entry">
      <div className="hearing-entry__date">
        <span className="hearing-entry__date-text">{formatDateTime(h.date, h.time)}</span>
        {next && <span className="hearing-entry__outcome">Next</span>}
      </div>

      <div className="hearing-entry__body">
        {draft ? (
          <>
            <div className="hearing-entry__edit-row">
              <label className="form-label">Hearing date<Req /></label>
              <ClearableDateInput value={draft.date} onChange={e => setField({ date: e.target.value })} />
            </div>
            <div className="hearing-entry__edit-row">
              <label className="form-label">Time<Req /></label>
              <input aria-label="Time" className="form-input" type="time" value={draft.time} onChange={e => setField({ time: e.target.value })} />
            </div>
            <div className="hearing-entry__edit-row">
              <label className="form-label">Mediator name</label>
              <input aria-label="Mediator name" className="form-input" maxLength={255} autoComplete="off" value={draft.mediatorName} onChange={e => setField({ mediatorName: e.target.value })} />
            </div>
            <textarea aria-label="Note" className="form-input hearing-entry__note-input" rows={3} maxLength={2000} placeholder="Note for this hearing date…" value={draft.note} onChange={e => setField({ note: e.target.value })} />
            <div className="hearing-entry__edit-actions">
              <button type="button" className="btn-outline btn-outline--sm" onClick={() => setDraft(null)} disabled={disabled}>Cancel</button>
              <button type="button" className="btn-gold btn-outline--sm" onClick={save} disabled={disabled || !draft.date || !draft.time}>Save</button>
            </div>
          </>
        ) : (
          <>
            {h.mediatorName && <p className="hearing-entry__note">Mediator: {h.mediatorName}</p>}
            <p className={`hearing-entry__note${h.note ? '' : ' hearing-entry__note--empty'}`}>{h.note || 'No note for this date'}</p>
          </>
        )}
      </div>

      {!draft && (
        <div className="hearing-entry__actions">
          <button type="button" className="btn-outline btn-outline--sm" onClick={startEdit} disabled={disabled} title="Edit this hearing">
            <Icon name="edit" /> Edit
          </button>
          <button type="button" className="btn-icon btn-icon--danger" onClick={() => onDelete(h)} disabled={disabled} aria-label="Delete this hearing entry" title="Delete this hearing entry">
            <Icon name="trash" />
          </button>
        </div>
      )}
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
  const [historyOpen, setHistoryOpen] = useState(false)
  const [documentsOpen, setDocumentsOpen] = useState(false)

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
      } catch {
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
            <div className="misc-details">
              <div><p className="misc-details__label">Title</p><p>{m.title || '—'}</p></div>
              <div><p className="misc-details__label">Case title</p><p>{m.caseTitle || '—'}</p></div>
              <div><p className="misc-details__label">Case number</p><p>{m.caseNo || '—'}</p></div>
              <div><p className="misc-details__label">Client</p><p>{m.clientName || '—'}</p></div>
              <div><p className="misc-details__label">Court</p><p>{m.court || '—'}</p></div>
              <div><p className="misc-details__label">District</p><p>{m.district || '—'}</p></div>
              <div><p className="misc-details__label">Next mediation</p><p>{!disposed && m.hearingDate ? formatDateTime(m.hearingDate, m.hearingTime) : '—'}</p></div>
              <div><p className="misc-details__label">Mediator</p><p>{m.mediatorName || '—'}</p></div>
              <div><p className="misc-details__label">Status</p><p>{[m.status, disposed && m.disposalOutcome].filter(Boolean).join(' — ') || '—'}</p></div>
              {disposed && m.disposedOn && (
                <div><p className="misc-details__label">Disposed off on</p><p>{formatDisplayDate(m.disposedOn)}</p></div>
              )}
              <div className="misc-details__action">
                <button type="button" className="btn-outline btn-outline--sm" onClick={() => setEditDraft({ title: m.title, caseId: m.caseId ?? null })} disabled={!!busy}>
                  <Icon name="edit" /> Edit details
                </button>
              </div>
            </div>
          )}

          {editDraft && (
            <div className="misc-details misc-details--edit">
              <div className="misc-grid__wide">
                <label className="form-label">Title<Req /></label>
                <input className="form-input" maxLength={255} autoComplete="off" value={editDraft.title} onChange={e => setEditDraft(d => ({ ...d, title: e.target.value }))} />
              </div>
              <div className="misc-grid__wide">
              <CasePick
                cases={cases}
                selectedId={editDraft.caseId}
                onSelect={caseId => setEditDraft(d => ({ ...d, caseId }))}
                onClear={() => setEditDraft(d => ({ ...d, caseId: null }))}
                emptyText="You have no cases yet."
              />
              </div>
              <div className="misc-grid__wide form-actions">
                <button type="button" className="btn-outline" onClick={() => setEditDraft(null)} disabled={!!busy}>Cancel</button>
                <button type="button" className="btn-gold" onClick={saveEdit} disabled={!!busy}>{busy === 'edit' ? 'Saving…' : 'Save'}</button>
              </div>
            </div>
          )}

          <div className="misc-section">
            {!disposed && !disposing && (
              <button type="button" className="btn-gold" onClick={() => setDisposing(true)} disabled={!!busy}>Mark as Disposed Off</button>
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
            <div className="hearing-history">
              <div className="hearing-history__header">
                <button type="button" className="hearing-history__toggle" aria-expanded={historyOpen} onClick={() => setHistoryOpen(v => !v)}>
                  <span className={`hearing-history__caret${historyOpen ? ' hearing-history__caret--open' : ''}`}><Chevron dir="right" /></span>
                  Hearing History{hearings.length > 0 ? ` (${hearings.length})` : ''}
                </button>
                {!disposed && (
                  <div className="hearing-history__actions">
                    <div className="hearing-history__next">
                      <span className="hearing-history__next-label">Next Hearing</span>
                      <strong className="hearing-history__next-date">{m.hearingDate ? formatDateTime(m.hearingDate, m.hearingTime) : '—'}</strong>
                      {dateReached && (
                        <button type="button" className="btn-outline btn-outline--sm" onClick={() => setUpdate(emptyUpdate(m))} disabled={!!busy}>
                          <Icon name="edit" /> {hasHeld ? 'Update' : 'Add date'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {!disposed && !dateReached && (
                <p className="doc-group__meta">You can update this after the mediation date.</p>
              )}

              {!disposed && dateReached && update && (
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

              {historyOpen && (hearings.length === 0 ? (
                <p className="hearing-history__empty">No hearing dates recorded yet.</p>
              ) : hearings.map(h => (
                <HearingRow
                  key={h.id}
                  hearing={h}
                  next={!disposed && h.date === m.hearingDate}
                  disabled={!!busy}
                  onSave={saveHearing}
                  onDelete={removeHearing}
                />
              )))}
            </div>
          </div>

          <div className="misc-docblock">
            <div className="misc-docblock__head">
              <button type="button" className="hearing-history__toggle" aria-expanded={documentsOpen} onClick={() => setDocumentsOpen(v => !v)}>
                <span className={`hearing-history__caret${documentsOpen ? ' hearing-history__caret--open' : ''}`}><Chevron dir="right" /></span>
                Documents{documents.length > 0 ? ` (${documents.length})` : ''}
              </button>
              <input type="file" id="mediation-documents" className="u-hidden" multiple onChange={uploadDocuments} />
              <label htmlFor="mediation-documents" className="btn-outline btn-outline--sm"><Icon name="folder" /> {busy === 'upload' ? 'Uploading…' : 'Add documents'}</label>
            </div>
            {documentsOpen && documents.length === 0 && <p className="doc-group__evidence-empty"><Icon name="inbox" /> No documents uploaded yet.</p>}
            {documentsOpen && documents.map(d => (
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
