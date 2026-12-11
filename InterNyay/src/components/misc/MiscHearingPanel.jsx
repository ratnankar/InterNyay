import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { confirmDialog } from '../../utils/confirmDialog'
import { getErrorMessage } from '../../utils/errorMessages'
import { formatDisplayDate } from '../../utils/dateUtils'
import HearingDateInput from '../common/HearingDateInput'
import Icon from '../common/Icon'
import { isActionBusyPath, useBusyPath, useBusyTick } from '../../utils/busyStore'
import SeeMoreList from '../common/SeeMoreList'
import { isDisposed } from './miscUtils'
import MiscHearingUpdate from './MiscHearingUpdate'
import Linkify from '../common/Linkify'
import { beginOrderTask, endOrderTask, usePendingOrders } from '../../utils/pendingOrders'

// Hearing history of one misc. application: opens and closes, holds the "next hearing date" with its Update button
// (while the application is pending), and lets each date be edited or deleted
export default function MiscHearingPanel({ app, onChange, defaultOpen = false }) {
  const { addToast, bumpHearings, handleViewDocument } = useApp()
  const pendingOrders = usePendingOrders()

  const [open, setOpen] = useState(defaultOpen)
  const [editingId, setEditingId] = useState(null)
  const [draft, setDraft] = useState('')
  const [draftNote, setDraftNote] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [refreshingNow, setRefreshing] = useState(false)
  // Also true while the server still reads the case from eCourts after a page refresh or a switch to another screen
  const refreshRunning = useBusyPath(`/cases/${app.caseId}/refresh-hearing`)
  const refreshing = refreshingNow || refreshRunning
  useBusyTick()

  const pending = !isDisposed(app)
  const portal = !!app.portalSynced
  // An application read from eCourts keeps its next date on the case, apart from the past hearings: it is listed first, with the
  // "Next" mark, like the next date of the other applications (which is in their own history)
  const history = app.hearings || []
  const rows = portal && app.hearingDate && !history.some(h => h.date === app.hearingDate)
    ? [{ id: 'next', date: app.hearingDate, note: '' }, ...history]
    : history

  // Hands the changed application to the page and refreshes the counts and the dashboard
  function applied(updated) {
    onChange?.(updated)
    bumpHearings(app.caseId)
  }

  async function save(h) {
    if (!draft) { addToast('A hearing entry needs a date', 'error'); return }
    if (draft === h.date && draftNote.trim() === (h.note || '')) { setEditingId(null); return }

    setBusyId(h.id)
    try {
      applied(await api.miscApplications.updateHearing(app.id, h.id, draft, draftNote.trim()))
      setEditingId(null)
      addToast(draft !== h.date ? 'Hearing date updated' : 'Hearing note saved')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not update the hearing date'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function refresh() {
    setRefreshing(true)
    try {
      const res = await api.cases.refreshHearing(app.caseId)
      applied(await api.miscApplications.get(app.id))
      addToast(res?.message || 'Updated from eCourts')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not read the application from eCourts'), 'error')
    } finally {
      setRefreshing(false)
    }
  }

  // The "Get order" button: an order is only downloaded from eCourts when asked for
  async function getOrder(h) {
    if (!beginOrderTask(h.id)) return
    try {
      await api.hearings.fetchOrder(h.id)
      applied(await api.miscApplications.get(app.id))
      addToast('Order downloaded')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not download the order from eCourts'), 'error')
    } finally {
      endOrderTask(h.id)
    }
  }

  async function remove(h) {
    const ok = await confirmDialog({
      message: `Delete the hearing on ${formatDisplayDate(h.date)}?${pending && h.date === app.hearingDate ? ' It is the next hearing date, so the application will have no next date.' : ''}`,
      confirmLabel: 'Delete',
    })
    if (!ok) return

    setBusyId(h.id)
    try {
      applied(await api.miscApplications.removeHearing(app.id, h.id))
      addToast('Hearing deleted')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not delete the hearing'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  // Refresh from eCourts: the symbol alone, next to the next hearing date it refreshes (it spins while eCourts is being read)
  const refreshButton = (
    <button type="button" className="btn-outline btn-outline--sm hearing-history__refresh-btn" disabled={refreshing} onClick={refresh}
      title="Read the next hearing date, history and status from eCourts again" aria-label={refreshing ? 'Refreshing…' : 'Refresh from eCourts'}>
      <Icon name="refresh" className={`hearing-history__refresh-icon${refreshing ? ' hearing-history__refresh-icon--spin' : ''}`} />
    </button>
  )

  return (
    <div className="hearing-history" onClick={e => e.stopPropagation()}>
      {/* Same header as a case's Hearing History: the toggle on the left, Next Hearing and Update on the right */}
      <div className="hearing-history__header">
        <button type="button" className="hearing-history__toggle" aria-expanded={open} onClick={() => setOpen(v => !v)}>
          <span className={`hearing-history__caret${open ? ' hearing-history__caret--open' : ''}`}>▸</span>
          Hearing History{rows.length > 0 ? ` (${rows.length})` : ''}
        </button>
        <div className="hearing-history__actions">
          {(pending || portal) && <MiscHearingUpdate app={app} onChange={onChange} beforeUpdate={portal && refreshButton} />}
        </div>
      </div>

      {open && (rows.length === 0 ? (
        <p className="hearing-history__empty">
          No hearing dates recorded yet.{(pending || portal) && <> Use <strong>Update</strong> above to set the next hearing date.</>}
        </p>
      ) : (
        <SeeMoreList items={rows} step={10} resetKey={app.id}>
          {shown => shown.map(h => {
            const editing = editingId === h.id
            const busy = busyId === h.id || isActionBusyPath(`/misc-applications/${app.id}/hearings/${h.id}`)
            return (
              <div key={h.id} className="hearing-entry">
                <div className="hearing-entry__date">
                  <span className="hearing-entry__date-text">{formatDisplayDate(h.date)}</span>
                  {pending && h.date === app.hearingDate && <span className="hearing-entry__outcome">Next</span>}
                </div>

                <div className="hearing-entry__body">
                  {editing ? (
                    <>
                      <div className="hearing-entry__edit-row">
                        <label className="form-label">Hearing date</label>
                        <HearingDateInput value={draft} caseId={app.caseId} onChange={setDraft} clearable={false} />
                      </div>
                      <textarea aria-label="Note for this hearing date…"
                        className="form-input hearing-entry__note-input"
                        rows={3}
                        maxLength={2000}
                        placeholder="Note for this hearing date…"
                        value={draftNote}
                        onChange={e => setDraftNote(e.target.value)}
                      />
                      <div className="hearing-entry__edit-actions">
                        <button type="button" className="btn-outline btn-outline--sm" onClick={() => setEditingId(null)} disabled={busy}>Cancel</button>
                        <button type="button" className="btn-gold btn-outline--sm" onClick={() => save(h)} disabled={busy || !draft}>
                          {busy ? 'Saving…' : 'Save'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className={`hearing-entry__note${h.note ? '' : ' hearing-entry__note--empty'}`}>
                      {h.note ? <Linkify text={h.note} /> : 'No note for this date'}
                    </p>
                  )}
                </div>

                {portal && (h.orderDocId ? (
                  <div className="hearing-entry__order">
                    <span className="hearing-entry__order-icon"><Icon name="file" /></span>
                    <span className="hearing-entry__order-name">Order - {formatDisplayDate(h.date)}</span>
                    <button type="button" className="btn-outline btn-outline--sm" title="Open in this tab"
                      onClick={() => handleViewDocument({ id: h.orderDocId, name: h.orderDocName })}>
                      <Icon name="eye" /> Open
                    </button>
                  </div>
                ) : h.orderOnEcourts ? (
                  <div className="hearing-entry__order-actions">
                    <button type="button" className="btn-outline btn-outline--sm" title="Download the order of this date from eCourts"
                      disabled={pendingOrders.has(h.id)} onClick={() => getOrder(h)}>
                      <Icon name="download" /> {pendingOrders.has(h.id) ? 'Getting order…' : 'Get order'}
                    </button>
                  </div>
                ) : h.orderDue && h.noOrderOnRecord ? (
                  <div className="hearing-entry__order-actions">
                    <span className="hearing-entry__order-note">No order for this date</span>
                  </div>
                ) : null)}

                {!editing && !portal && (
                  <div className="hearing-entry__actions">
                    <button type="button" className="btn-outline btn-outline--sm" title="Edit this hearing's date and note" disabled={busy}
                      onClick={() => { setDraft(h.date); setDraftNote(h.note || ''); setEditingId(h.id) }}>
                      <Icon name="edit" /> Edit
                    </button>
                    <button type="button" className="btn-icon btn-icon--danger" title="Delete this hearing entry" aria-label="Delete this hearing entry"
                      disabled={busy} onClick={() => remove(h)}>
                      <Icon name="trash" />
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </SeeMoreList>
      ))}
    </div>
  )
}
