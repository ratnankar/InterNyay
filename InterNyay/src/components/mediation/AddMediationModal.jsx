import { useMemo, useState } from 'react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { getErrorMessage } from '../../utils/errorMessages'
import useUnsavedGuard from '../../hooks/useUnsavedGuard'
import ClearableDateInput from '../common/ClearableDateInput'
import Icon from '../common/Icon'
import ModalPortal from '../common/ModalPortal'
import Req from '../common/Req'
import SearchPick from '../misc/SearchPick'

const STEP_CASE = 'case'
const STEP_DETAILS = 'details'

const emptyForm = () => ({ caseId: null, title: '', date: '', time: '' })

const matchesCase = (c, q) => (c.title || '').toLowerCase().includes(q) || (c.caseNo || '').toLowerCase().includes(q)

export function caseChoicesOf(cases) {
  const isOpen = c => !['Decided', 'Withdrawn'].includes(c.status)
  return [...cases].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)))
}

export function CasePick({ cases, selectedId, onSelect, onClear, emptyText }) {
  const choices = useMemo(() => caseChoicesOf(cases), [cases])
  return (
    <SearchPick
      label="Case"
      optional
      placeholder="Search by case title or number…"
      items={choices}
      selectedId={selectedId}
      onSelect={c => onSelect(Number(c.id))}
      onClear={onClear}
      matches={matchesCase}
      renderMain={c => c.title}
      renderMeta={c => [c.caseNo, c.clientName].filter(Boolean).join(' • ')}
      emptyText={emptyText}
    />
  )
}

export default function AddMediationModal({ onClose, onCreated }) {
  const { cases, addToast } = useApp()

  const [step, setStep] = useState(STEP_CASE)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const set = patch => setForm(f => ({ ...f, ...patch }))
  const chosenCase = cases.find(c => Number(c.id) === Number(form.caseId))
  const dirty = form.caseId != null || !!form.title.trim() || !!form.date || !!form.time

  function problem() {
    if (!form.title.trim()) return 'Enter the mediation title'
    if (!form.date) return 'Choose the mediation date'
    if (!form.time) return 'Choose the mediation time'
    return ''
  }

  async function save() {
    const issue = problem()
    if (issue) {
      setStep(STEP_DETAILS)
      addToast(issue, 'error')
      return
    }

    setSaving(true)
    try {
      const created = await api.mediations.create({
        caseId: form.caseId,
        title: form.title.trim(),
        hearingDate: form.date,
        hearingTime: form.time,
      })
      addToast('Mediation added')
      onCreated(created)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not add the mediation'), 'error')
    } finally {
      setSaving(false)
    }
  }

  const { requestClose, dialog, overlayHandlers } = useUnsavedGuard({ dirty, onSave: save, onDiscard: onClose })

  function skipCase() {
    set({ caseId: null })
    setStep(STEP_DETAILS)
  }

  return (
    <>
      <ModalPortal>
        <div className="overlay" {...overlayHandlers}>
          <div className="modal modal--md misc-modal" onClick={e => e.stopPropagation()}>

            <div className="modal__header">
              <h2 className="modal__title">Add Mediation</h2>
              <button type="button" aria-label="Close" title="Close" className="btn-icon" onClick={requestClose}><Icon name="close" /></button>
            </div>

            {step === STEP_CASE && (
              <div className="mediation-form">
                <p className="mediation-step-hint">Is this mediation part of one of your cases? Select the case, or skip to add it without one.</p>

                <CasePick
                  cases={cases}
                  selectedId={form.caseId}
                  onSelect={caseId => set({ caseId })}
                  onClear={() => set({ caseId: null })}
                  emptyText="You have no cases yet. You can skip this step."
                />

                <div className="form-actions">
                  <button type="button" className="btn-outline" onClick={skipCase}>Skip</button>
                  <button type="button" className="btn-gold" disabled={form.caseId == null} onClick={() => setStep(STEP_DETAILS)}>Next</button>
                </div>
              </div>
            )}

            {step === STEP_DETAILS && (
              <div className="mediation-form">
                <div className="mediation-case-line">
                  <span className="mediation-case-line__label">Case</span>
                  <span className="mediation-case-line__name">
                    {chosenCase ? [chosenCase.title, chosenCase.caseNo].filter(Boolean).join(' • ') : 'Not linked to a case'}
                  </span>
                  <button type="button" className="btn-outline btn-outline--sm" onClick={() => setStep(STEP_CASE)} disabled={saving}>Change</button>
                </div>

                <div>
                  <label className="form-label">Title<Req /></label>
                  <input
                    className="form-input"
                    maxLength={255}
                    placeholder="e.g. Pre-litigation mediation"
                    autoComplete="off"
                    value={form.title}
                    onChange={e => set({ title: e.target.value })}
                  />
                </div>

                <div className="misc-grid">
                  <div>
                    <label className="form-label">Date<Req /></label>
                    <ClearableDateInput value={form.date} onChange={e => set({ date: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Time<Req /></label>
                    <input className="form-input" type="time" value={form.time} onChange={e => set({ time: e.target.value })} />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="button" className="btn-outline" onClick={() => setStep(STEP_CASE)} disabled={saving}>Back</button>
                  <button type="button" className="btn-gold" onClick={save} disabled={saving}>{saving ? 'Adding…' : 'Add Mediation'}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </ModalPortal>
      {dialog}
    </>
  )
}
