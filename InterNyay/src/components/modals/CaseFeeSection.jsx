import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../../context/AppContext'
import { feeTypesFor, feeTypeLabel, feeTypeIcon, stageTotal } from '../../utils/feeUtils'
import { formatCurrency } from '../../utils/formatUtils'
import { formatDisplayDate } from '../../utils/dateUtils'
import api from '../../services/api'

import Icon from '../common/Icon'
import ClearableDateInput from '../common/ClearableDateInput'
function FeeAmountDateNote({ date }) {
  if (!date) return null
  return (
    <p className="fee-amount-date-note">
      Set on {formatDisplayDate(date)}
    </p>
  )
}

function PaidStatusToggle({ paid, onChange }) {
  return (
    <div className="paid-status-toggle" role="group" aria-label="Payment status">
      <button aria-pressed={!paid}
        type="button"
        className={`paid-status-btn paid-status-btn--unpaid${!paid ? ' paid-status-btn--active' : ''}`}
        onClick={() => onChange(false)}
      >
        Unpaid
      </button>
      <button aria-pressed={!!(paid)}
        type="button"
        className={`paid-status-btn paid-status-btn--paid${paid ? ' paid-status-btn--active' : ''}`}
        onClick={() => onChange(true)}
      >
        Paid
      </button>
    </div>
  )
}

function HearingFeeUpdateRow({ row, decidedAmount, dateLabel, onChange, onRemove, receivedOnly = false }) {
  const hasDecided = Number(decidedAmount) > 0
  const askFee = !hasDecided && !receivedOnly

  const received = row.amountReceived === '' || row.amountReceived == null ? '' : row.amountReceived
  const ownAmount = row.amount === '' || row.amount == null ? '' : row.amount
  const feeAmount = hasDecided ? Number(decidedAmount) || 0 : ownAmount

  const remaining = Math.max((Number(feeAmount) || 0) - (Number(received) || 0), 0)

  return (
    <div className="fee-hearing-update-row">
      <div className="fee-hearing-update-row__head">
        <span className="fee-hearing-update-row__date"><Icon name="calendar" /> {dateLabel}</span>
        {hasDecided && (
          <span className="fee-hearing-update-row__ref">Hearing Fee: {formatCurrency(decidedAmount)}</span>
        )}
      </div>

      <div className={`fee-hearing-update-row__inputs${!askFee ? ' fee-hearing-update-row__inputs--single' : ''}`}>
        {askFee && (
          <div className="form-input-wrap">
            <span className="form-input-prefix">₹</span>
            <input
              className="form-input form-input--prefix"
              type="number"
              min="0"
              placeholder="Fee for this hearing"
              aria-label="Fee for this hearing"
              value={ownAmount}
              onChange={e => onChange('amount', e.target.value)}
            />
          </div>
        )}

        <div className="form-input-wrap">
          <span className="form-input-prefix">₹</span>
          <input
            className="form-input form-input--prefix"
            type="number"
            min="0"
            placeholder="Received today"
            aria-label="Amount received"
            value={received}
            onChange={e => onChange('amountReceived', e.target.value)}
          />
        </div>

        {onRemove && (
          <button type="button" className="btn-icon" title="Remove this fee entry" aria-label="Remove this fee entry" onClick={onRemove}>
            <Icon name="close" />
          </button>
        )}
      </div>

      {!receivedOnly && feeAmount !== '' && (
        <p className={`fee-hearing-update-row__remaining${remaining === 0 ? ' fee-hearing-update-row__remaining--clear' : ''}`}>
          {remaining > 0 ? `Remaining: ${formatCurrency(remaining)}` : <>Fully received <Icon name="check" /></>}
        </p>
      )}
    </div>
  )
}

function AdHocHearingFeeList({ hearingFees, addRow, updateRow, removeRow }) {
  return (
    <div className="fee-hearing-list">
      <div className="fee-hearing-list__header">
        <p className="form-label u-mb-0">Hearing Fees</p>
        <button type="button" className="btn-outline btn-outline--sm" onClick={addRow}>
          + Add Hearing Fee
        </button>
      </div>

      {hearingFees.length === 0 && (
        <p className="fee-hearing-empty">
          No hearing fees added yet — record a payment collected at a specific hearing.
        </p>
      )}

      {hearingFees.map(row => (
        <div
          key={row.id}
          className="fee-hearing-row fee-hearing-row--adhoc"
        >
          <ClearableDateInput
            className="form-input"
            aria-label="Hearing date"
            value={row.date}
            onChange={e => updateRow(row.id, 'date', e.target.value)}
          />
          <div className="form-input-wrap">
            <span className="form-input-prefix">₹</span>
            <input
              className="form-input form-input--prefix"
              type="number"
              min="0"
              placeholder="Received"
              aria-label="Amount received"
              value={row.amountReceived ?? ''}
              onChange={e => updateRow(row.id, 'amountReceived', e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn-icon"
            title="Remove"
            onClick={() => removeRow(row.id)}
          >
            <Icon name="close" />
          </button>
        </div>
      ))}
    </div>
  )
}

function FeeViewRow({ label, amount }) {
  return (
    <div className="fee-view__row">
      <span className="fee-view__name">{label || 'Untitled'}</span>
      <strong className="fee-view__amount">{formatCurrency(Number(amount) || 0)}</strong>
    </div>
  )
}

function StageFeeView({ stageFees, feeType }) {
  return (
    <div className="fee-view">
      <p className="fee-type-locked">
        <span className="fee-type-locked__label">Fee Type</span>
        <span className="fee-type-locked__value">
          <span className="fee-type-locked__icon"><Icon name={feeTypeIcon(feeType)} /></span>
          {feeTypeLabel(feeType)}
        </span>
      </p>

      <div className="fee-view__group">
        <p className="form-label">Stages</p>
        {stageFees.length === 0 && <p className="fee-hearing-empty">No stages have been set for this case.</p>}
        {stageFees.map(row => (
          <FeeViewRow key={row.id} label={row.name} amount={row.amount} />
        ))}
        {stageFees.length > 0 && (
          <div className="fee-view__total">
            <span>Total across {stageFees.length} {stageFees.length === 1 ? 'stage' : 'stages'}</span>
            <strong>{formatCurrency(stageTotal(stageFees))}</strong>
          </div>
        )}
      </div>

    </div>
  )
}

export default function CaseFeeSection({
  form,
  setForm,
  addRow,
  updateRow,
  removeRow,
  corporatePanel = false,
  hasClient = true,
  updateMode = false,
  caseId = null,
  focusDate = null,
  readOnly = false,
  hideHearingFees = false,
}) {
  const {
    newCaseForm, setNewCaseForm,
    addHearingFeeRow, updateHearingFeeRow, removeHearingFeeRow,
  } = useApp()

  const feeForm = form || newCaseForm
  const setFeeForm = setForm || setNewCaseForm
  const addHearingRow = addRow || addHearingFeeRow
  const updateHearingRow = updateRow || updateHearingFeeRow
  const removeHearingRow = removeRow || removeHearingFeeRow

  const {
    totalFeeAmount, totalFeeAmountDate,
    initialAmount, initialAmountDate,
    dateWiseAmount, hearingFees,
  } = feeForm

  const stageFees = feeForm.stageFees || []

  const feeTypes = feeTypesFor({ corporatePanel, hasClient })
  const allowed = feeTypes.map(t => t.value)

  const feeType = allowed.includes(feeForm.feeType) ? feeForm.feeType : allowed[0]

  const allowedKey = allowed.join('|')
  useEffect(() => {
    setFeeForm(f => (allowed.includes(f.feeType) ? f : { ...f, feeType: allowed[0] }))
  }, [allowedKey])

  const addStage = () =>
    setFeeForm(f => ({
      ...f,
      stageFees: [...(f.stageFees || []), { id: Date.now(), name: '', amount: '', paid: false }],
    }))

  const updateStage = (id, field, value) =>
    setFeeForm(f => ({
      ...f,
      stageFees: (f.stageFees || []).map(row => (row.id === id ? { ...row, [field]: value } : row)),
    }))

  const removeStage = id =>
    setFeeForm(f => ({ ...f, stageFees: (f.stageFees || []).filter(row => row.id !== id) }))

  const dashboardView = updateMode && !!focusDate

  const [hearingsLoading, setHearingsLoading] = useState(false)

  useEffect(() => {
    if (!updateMode || feeType !== 'DATEWISE' || !caseId) return

    let cancelled = false
    setHearingsLoading(true)

    api.cases.hearings(caseId)
      .then(rows => {
        if (cancelled) return

        const dates = (Array.isArray(rows) ? rows : [])
          .map(h => h.date)
          .filter(Boolean)

        setFeeForm(f => {
          const existingByDate = new Map((f.hearingFees || []).map(r => [r.date, r]))

          const merged = dates.map(date =>
            existingByDate.get(date) || { id: `h-${date}`, date, amount: '', amountReceived: '', paid: false }
          )

          if (focusDate && !merged.some(r => r.date === focusDate)) {
            merged.push(
              existingByDate.get(focusDate) || { id: `h-${focusDate}`, date: focusDate, amount: '', amountReceived: '', paid: false }
            )
          }

          return { ...f, hearingFees: merged }
        })
      })
      .catch(() => { })
      .finally(() => { if (!cancelled) setHearingsLoading(false) })

    return () => { cancelled = true }
  }, [updateMode, feeType, caseId, focusDate])

  const datewiseRows = useMemo(() => {
    const rows = focusDate ? hearingFees.filter(r => r.date === focusDate) : hearingFees
    return [...rows].sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  }, [hearingFees, focusDate])

  const todaysAdHocRow = hearingFees.find(r => r.date === focusDate)

  const addTodaysHearingFeeRow = () =>
    setFeeForm(f => ({
      ...f,
      hearingFees: [...(f.hearingFees || []), { id: Date.now(), date: focusDate, amount: '', amountReceived: '', paid: false }],
    }))

  if (readOnly) {
    return (
      <div className="fee-section">
        <StageFeeView stageFees={stageFees} feeType={feeForm.feeType} />
      </div>
    )
  }

  return (
    <div className="fee-section">
      <p className="client-section__label">Fees</p>

      {updateMode ? (
        <p className="fee-type-locked">
          <span className="fee-type-locked__label">Fee Type</span>
          <span className="fee-type-locked__value">
            <span className="fee-type-locked__icon"><Icon name={feeTypeIcon(feeType)} /></span>
            {feeTypeLabel(feeType)}
          </span>
        </p>
      ) : (
        <div className="fee-type-toggle">
          {feeTypes.map(t => (
            <button aria-pressed={!!(feeType === t.value)}
              key={t.value}
              type="button"
              className={`fee-type-btn${feeType === t.value ? ' fee-type-btn--active' : ''}`}
              onClick={() => setFeeForm(f => ({ ...f, feeType: t.value }))}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {corporatePanel && (
        <p className="fee-panel-note">Corporate Panel client — billed stage wise.</p>
      )}

      {feeType === 'STAGEWISE' && (
        <div className="fee-stagewise">
          <div className="fee-hearing-list__header">
            <p className="form-label u-mb-0">
              Stages
            </p>
            <button type="button" className="btn-outline btn-outline--sm" onClick={addStage}>
              + Add Stage
            </button>
          </div>

          {stageFees.length === 0 && (
            <p className="fee-hearing-empty">
              No stages added yet. Add a stage, name it — Notice, Reply, Evidence, Arguments… — and enter its fee.
            </p>
          )}

          {stageFees.map((row, i) => (
            <div key={row.id} className="fee-hearing-row fee-additional-row">
              <input
                className="form-input"
                type="text"
                maxLength={255}
                placeholder={`Stage ${i + 1} name, e.g. Notice`}
                aria-label={`Stage ${i + 1} name`}
                value={row.name}
                onChange={e => updateStage(row.id, 'name', e.target.value)}
              />
              <div className="form-input-wrap fee-hearing-row__amount">
                <span className="form-input-prefix">₹</span>
                <input
                  className="form-input form-input--prefix"
                  type="number"
                  min="0"
                  placeholder="Amount"
                  aria-label={`Stage ${i + 1} amount`}
                  value={row.amount}
                  onChange={e => updateStage(row.id, 'amount', e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn-icon"
                title="Remove stage"
                onClick={() => removeStage(row.id)}
              >
                <Icon name="close" />
              </button>
            </div>
          ))}

          {stageFees.length > 0 && (
            <p className="fee-commission__preview">
              Total across {stageFees.length} {stageFees.length === 1 ? 'stage' : 'stages'}:{' '}
              <strong>{formatCurrency(stageTotal(stageFees))}</strong>
            </p>
          )}
        </div>
      )}

      {feeType === 'TOTAL' && (
        dashboardView ? (
          <div className="fee-onetime-dashboard">
            {todaysAdHocRow ? (
              <HearingFeeUpdateRow
                row={todaysAdHocRow}
                decidedAmount={0}
                receivedOnly
                dateLabel={formatDisplayDate(focusDate)}
                onChange={(field, value) => updateHearingRow(todaysAdHocRow.id, field, value)}
                onRemove={() => removeHearingRow(todaysAdHocRow.id)}
              />
            ) : (
              <button type="button" className="btn-outline btn-outline--sm" onClick={addTodaysHearingFeeRow}>
                + Add Hearing Fee
              </button>
            )}
          </div>
        ) : (
          <div className="fee-onetime">
            <div className="fee-commission__inputs">
              <div>
                <label className="form-label">Initial Amount</label>
                <div className="form-input-wrap">
                  <span className="form-input-prefix">₹</span>
                  <input aria-label="Paid at the start"
                    className="form-input form-input--prefix"
                    type="number"
                    min="0"
                    placeholder="Paid at the start"
                    value={initialAmount}
                    onChange={e =>
                      setFeeForm(f => ({ ...f, initialAmount: e.target.value }))
                    }
                  />
                </div>
                <FeeAmountDateNote date={initialAmountDate} />
                <PaidStatusToggle
                  paid={!!feeForm.initialPaid}
                  onChange={val => setFeeForm(f => ({ ...f, initialPaid: val }))}
                />
              </div>

              <div>
                <label className="form-label">One-Time Fee Amount</label>
                <div className="form-input-wrap">
                  <span className="form-input-prefix">₹</span>
                  <input
                    className="form-input form-input--prefix"
                    type="number"
                    min="0"
                    placeholder="e.g. 50000"
                    value={totalFeeAmount}
                    onChange={e =>
                      setFeeForm(f => ({ ...f, totalFeeAmount: e.target.value }))
                    }
                  />
                </div>
                <FeeAmountDateNote date={totalFeeAmountDate} />
              </div>
            </div>

            {!hideHearingFees && (
              <AdHocHearingFeeList
                hearingFees={hearingFees}
                addRow={addHearingRow}
                updateRow={updateHearingRow}
                removeRow={removeHearingRow}
              />
            )}
          </div>
        )
      )}

      {feeType === 'DATEWISE' && (
        <div className="fee-datewise">
          {!dashboardView && (
            <div className="fee-commission__inputs">
              <div>
                <label className="form-label">Initial Amount</label>
                <div className="form-input-wrap">
                  <span className="form-input-prefix">₹</span>
                  <input aria-label="Paid at filing"
                    className="form-input form-input--prefix"
                    type="number"
                    min="0"
                    placeholder="Paid at filing"
                    value={initialAmount}
                    onChange={e =>
                      setFeeForm(f => ({ ...f, initialAmount: e.target.value }))
                    }
                  />
                </div>
                <FeeAmountDateNote date={initialAmountDate} />
                <PaidStatusToggle
                  paid={!!feeForm.initialPaid}
                  onChange={val => setFeeForm(f => ({ ...f, initialPaid: val }))}
                />
              </div>

              <div>
                <label className="form-label">Date-wise Amount</label>
                <div className="form-input-wrap">
                  <span className="form-input-prefix">₹</span>
                  <input aria-label="Charged at every hearing"
                    className="form-input form-input--prefix"
                    type="number"
                    min="0"
                    placeholder="Charged at every hearing"
                    value={dateWiseAmount}
                    onChange={e =>
                      setFeeForm(f => ({ ...f, dateWiseAmount: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {!(hideHearingFees && !updateMode) && (
          <div className="fee-hearing-list">
            <div className="fee-hearing-list__header">
              <p className="form-label u-mb-0">
                {dashboardView ? "Today's Hearing Fee" : 'Hearing Dates'}
              </p>
              {!updateMode && (
                <button
                  type="button"
                  className="btn-outline btn-outline--sm"
                  onClick={addHearingRow}
                >
                  + Add Date
                </button>
              )}
            </div>

            {updateMode ? (
              <>
                {hearingsLoading && (
                  <p className="fee-hearing-empty">Loading hearing history…</p>
                )}

                {!hearingsLoading && datewiseRows.length === 0 && (
                  <p className="fee-hearing-empty">
                    {focusDate
                      ? 'No hearing recorded for this date yet.'
                      : "No hearings recorded for this case yet — fee rows follow the case's hearing history."}
                  </p>
                )}

                {!hearingsLoading && datewiseRows.map(row => (
                  <HearingFeeUpdateRow
                    key={row.id}
                    row={row}
                    decidedAmount={Number(dateWiseAmount) || 0}
                    dateLabel={row.date ? formatDisplayDate(row.date) : 'No date'}
                    onChange={(field, value) => updateHearingRow(row.id, field, value)}
                  />
                ))}
              </>
            ) : (
              <>
                {hearingFees.length === 0 && (
                  <p className="fee-hearing-empty">
                    No hearing dates added yet. Each date charges the Date-wise Amount above.
                  </p>
                )}

                {hearingFees.map(row => (
                  <div key={row.id} className="fee-hearing-row fee-hearing-row--single">
                    <ClearableDateInput
                      className="form-input"

                      value={row.date}
                      onChange={e => updateHearingRow(row.id, 'date', e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-icon"
                      title="Remove"
                      onClick={() => removeHearingRow(row.id)}
                    >
                      <Icon name="close" />
                    </button>
                  </div>
                ))}

                {hearingFees.length > 0 && (
                  <p className="fee-commission__preview">
                    {hearingFees.length} {hearingFees.length === 1 ? 'date' : 'dates'} ×{' '}
                    {formatCurrency(Number(dateWiseAmount) || 0)}:{' '}
                    <strong>{formatCurrency(hearingFees.length * (Number(dateWiseAmount) || 0))}</strong>
                  </p>
                )}
              </>
            )}
          </div>
          )}
        </div>
      )}
    </div>
  )
}
