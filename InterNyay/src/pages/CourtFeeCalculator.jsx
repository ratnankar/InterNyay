import { useState, useMemo } from 'react'
import Dropdown from '../components/common/Dropdown'
import Icon from '../components/common/Icon'
import useFeeRules from '../hooks/useFeeRules'
import usePersistedState from '../hooks/usePersistedState'
import { COURT_TYPES } from '../utils/courtFeesAct'

function fmt(n) {
  const x = Number(n)
  return '₹' + x.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(x) ? 0 : 2, maximumFractionDigits: 2 })
}

export default function CourtFeeCalculator() {
  const rules = useFeeRules()
  const { ruleOf, matterNeedsValue, chargeableValue, calcFee, consumerForum, jurisdictions, jurisdictionOf, usesJurisdiction } = rules
  const [savedType,   setCaseType]    = usePersistedState('fee_calc_type', 'civil')
  const caseType = ruleOf(savedType) ? savedType : 'civil'
  const [claimValue,  setClaimValue]  = useState('')
  const [calculated,  setCalculated]  = useState(false)
  const [stateKey,   setStateKey]   = usePersistedState('fee_calc_state', '')

  const matter     = ruleOf(caseType)
  const needsValue = !!matter && matterNeedsValue(matter)
  const isFixed    = !!matter && !needsValue
  const cv         = parseFloat(claimValue) || 0

  const state      = jurisdictionOf(stateKey)
  const byState    = usesJurisdiction(matter)

  const courtFee   = useMemo(() => calcFee(matter, cv, state.key), [matter, cv, state, rules])
  const isReady    = !!matter && (isFixed || (cv > 0 && calculated))

  const reset = () => setCalculated(false)
  const pickType = value => { setCaseType(value); reset() }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Court Fee Calculator</h1>
          <p className="page-subtitle">Court fees under the Court Fees Act, 1870 (Schedules I and II)</p>
        </div>
      </div>

      <div className="calculator__layout">
        <div className="calculator__left">

          <div className="card calc-step">
            <p className="calc-step__label">Step 1 — Select Case Type</p>
            <div className="calc-type-grid">
              {COURT_TYPES.map(ct => (
                <button aria-pressed={!!(caseType === ct.value)} key={ct.value}
                  className={`calc-type-btn${caseType === ct.value ? ' calc-type-btn--active' : ''}`}
                  onClick={() => pickType(ct.value)}>
                  <div className="calc-type-btn__icon"><Icon name={ct.icon} /></div>
                  <p className="calc-type-btn__label">{ct.label}</p>
                  <p className="calc-type-btn__desc">{ct.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="card calc-step">
            <p className="calc-step__label">Step 2 — Case Details</p>
            {(byState || !matter || needsValue) && (
            <div className="calc-details-grid">
              {byState && (
                <div>
                  <label className="form-label">State / Union Territory</label>
                  <Dropdown className="form-input" aria-label="State or Union Territory" value={state.key}
                    onChange={e => { setStateKey(e.target.value); reset() }}>
                    {jurisdictions.map(j => <option key={j.key} value={j.key}>{j.label}</option>)}
                  </Dropdown>
                </div>
              )}

              {!matter ? (
                <div>
                  <label className="form-label">Fee Type</label>
                  <div className="calc-fixed-badge">No fee set up for this case type</div>
                </div>
              ) : needsValue && (
                <div>
                  <label className="form-label">{matter.valueLabel || 'Claim / Subject Matter Value (₹)'}</label>
                  <div className="form-input-wrap">
                    <span className="form-input-prefix">₹</span>
                    <input className="form-input form-input--prefix" type="number" inputMode="decimal" min="0" aria-label={matter.valueLabel || 'Claim or subject matter value in rupees'}
                      placeholder="e.g. 500000" value={claimValue}
                      onChange={e => { setClaimValue(e.target.value); reset() }} />
                  </div>
                </div>
              )}
            </div>
            )}

            <div className="calc-estimate">
              <div className="calc-estimate__info" aria-live="polite">
                <p className="calc-estimate__label">
                  Fee Estimate • {COURT_TYPES.find(c => c.value === caseType)?.label} • {byState ? state.label : 'Court Fees Act, 1870'}
                </p>
                {!isReady ? (
                  <p className="calc-estimate__hint">Fill in the details and click <strong>Calculate Court Fee</strong></p>
                ) : (
                  <>
                    <p className="calc-estimate__amount">{courtFee === 0 ? 'Nil' : fmt(courtFee)}</p>
                    <p className="calc-estimate__basis">
                      {matter.label}{matter.ref ? <> — {matter.ref}</> : null}
                      {needsValue && cv > 0 && matter.kind !== 'scale' && <> • on value of {fmt(chargeableValue(matter, cv))}</>}
                      {matter.mult > 1 && cv > 0 && <> ({matter.mult} × {fmt(cv)})</>}
                      {matter.kind === 'half' && <> • half of the ad valorem fee</>}
                      {caseType === 'consumer' && cv > 0 && <> • Forum by value: {consumerForum(cv)}</>}
                      {' • Court fees are not subject to GST.'}
                    </p>
                  </>
                )}
              </div>
              {(needsValue || !matter) && (
                <button type="button" className="btn-gold calc-submit-btn calc-estimate__btn" disabled={!matter}
                  onClick={() => setCalculated(true)}>
                  Calculate Court Fee <Icon name="arrow-right" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="calculator__right">
          <div className="card calc-info-card">
            <p className="calc-info-card__title"><Icon name="pin" /> Important Notes</p>
            {[...(byState ? state.notes || [] : []), ...rules.notes].map((note, i) => (
              <div key={i} className="calc-info-card__note-row">
                <span className="calc-info-card__bullet">•</span>
                <p className="calc-info-card__note">{note}</p>
              </div>
            ))}
          </div>

          <div className="card calc-info-card">
            <p className="calc-info-card__title"><Icon name="bolt" /> Quick Reference</p>
            <p className="calc-info-card__sub">Ad valorem fees for {state.label}</p>
            {rules.quickRefFor(state.key).map(([label, fee]) => (
              <div key={label} className="calc-quick-row">
                <p className="calc-quick-row__label">{label}</p>
                <p className="calc-quick-row__fee">{fee}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
