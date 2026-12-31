import AutoLoad from '../common/AutoLoad'
import { useMemo, useRef, useState } from 'react'
import usePersistedState from '../../hooks/usePersistedState'
import { useApp } from '../../context/AppContext'
import ModalPortal from '../common/ModalPortal'
import Icon from '../common/Icon'
import SearchInput from '../common/SearchInput'
import { formatDate, formatDisplayDate, parseIsoDate } from '../../utils/dateUtils'
import { IMPORT_CATEGORIES, categoryLabel, parseMyCases } from '../../utils/myCasesImport'
import { cleanCnr } from '../../utils/text'

const HEARING_CHIPS = [
  { key: 'all',      label: 'All hearings' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'passed',   label: 'Date passed' },
  { key: 'none',     label: 'No date' },
]
const RANGE_CHIPS = [
  { key: 'all',      label: 'All upcoming' },
  { key: 'today',    label: 'Today' },
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'week',     label: 'Next 7 days' },
  { key: 'month',    label: 'This month' },
]

function matchesHearing(nextDate, when, range) {
  if (when === 'all') return true
  const valid = nextDate && !Number.isNaN(parseIsoDate(nextDate).getTime())
  if (when === 'none') return !valid
  if (!valid) return false
  const now = new Date()
  const day = offset => formatDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset))
  if (when === 'passed') return nextDate < day(0)
  if (nextDate < day(0)) return false
  switch (range) {
    case 'today':    return nextDate === day(0)
    case 'tomorrow': return nextDate === day(1)
    case 'week':     return nextDate <= day(7)
    case 'month':    return nextDate.slice(0, 7) === day(0).slice(0, 7)
    default:         return true
  }
}

const PAGE = 40

export default function ImportCasesModal({ items, onLoaded, onClear, onAdd, onClose }) {
  const { cases } = useApp()

  const fileRef = useRef(null)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  const [category, setCategory] = usePersistedState('import_category', 'all', ['all', ...IMPORT_CATEGORIES.map(c => c.key)])
  const [when, setWhen] = usePersistedState('import_hearing', 'all', ['all', 'upcoming', 'passed', 'none'])
  const [range, setRange] = usePersistedState('import_range', 'all', ['all', 'today', 'tomorrow', 'week', 'month'])
  const [status, setStatus] = usePersistedState('import_status', 'pending', ['pending', 'decided', 'all'])
  const [onlyNew, setOnlyNew] = usePersistedState('import_only_new', true, [true, false])
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)

  const saved = useMemo(
    () => new Set((cases || []).map(c => cleanCnr(c.cnrNo)).filter(Boolean)),
    [cases]
  )

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setProblem('')
    setBusy(true)
    try {
      const list = parseMyCases(await file.text())
      onLoaded(list)
      setShown(PAGE)
    } catch (err) {
      setProblem(err.message || 'Could not read this file')
    } finally {
      setBusy(false)
    }
  }

  const base = useMemo(() => {
    if (!items) return []
    return items.filter(i =>
      (status === 'all' || (status === 'pending') === i.pending) &&
      (!onlyNew || !saved.has(i.cnr))
    )
  }, [items, status, onlyNew, saved])

  const counts = useMemo(() => {
    const out = {}
    for (const i of base) out[i.category] = (out[i.category] || 0) + 1
    return out
  }, [base])

  const showWhen = status !== 'decided'

  const pendingInCategory = useMemo(
    () => base.filter(i => i.pending && (category === 'all' || i.category === category)),
    [base, category]
  )
  const whenCounts = useMemo(() => {
    const out = {}
    for (const c of HEARING_CHIPS) out[c.key] = pendingInCategory.filter(i => matchesHearing(i.nextDate, c.key, 'all')).length
    return out
  }, [pendingInCategory])
  const rangeCounts = useMemo(() => {
    const out = {}
    for (const c of RANGE_CHIPS) out[c.key] = pendingInCategory.filter(i => matchesHearing(i.nextDate, 'upcoming', c.key)).length
    return out
  }, [pendingInCategory])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return base
      .filter(i => category === 'all' || i.category === category)
      .filter(i => !showWhen || when === 'all' || (i.pending && matchesHearing(i.nextDate, when, range)))
      .filter(i => !q || [i.cnr, i.petitioner, i.respondent, i.caseNo, i.type, i.court].some(v => String(v).toLowerCase().includes(q)))
      .sort((a, b) => (a.nextDate || '9999').localeCompare(b.nextDate || '9999'))
  }, [base, category, query, showWhen, when, range])

  const total = items?.length || 0
  const savedCount = items ? items.filter(i => saved.has(i.cnr)).length : 0

  return (
    <ModalPortal>
      <div className="overlay">
        <div className="modal modal--import" onClick={e => e.stopPropagation()}>

          <div className="modal__header">
            <h2 className="modal__title">Import from eCourts</h2>
            <button aria-label="Close" title="Close" type="button" className="btn-icon" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>

          <input ref={fileRef} type="file" accept=".txt,.json,text/plain,application/json" hidden onChange={pick} />

          {!items && (
            <>
              <p className="form-label">Upload the My Cases file</p>
              <p className="case-parties__hint u-mb-12">
                Download your cases from the eCourts Services app or website (My Cases, then download) and upload the .txt file here.
                The cases are sorted into categories and you add them one by one. Only the CNR number is used: every case is
                read from eCourts again, as when you add a case by CNR.
              </p>
              <button type="button" className="btn-gold" onClick={() => fileRef.current?.click()} disabled={busy}>
                {busy ? 'Reading…' : 'Choose file'}
              </button>
              {problem && <p className="case-judge-hint case-judge-hint--none u-mt-10" role="alert">{problem}</p>}
            </>
          )}

          {items && (
            <>
              <div className="import-summary">
                <span><strong>{total}</strong> cases in the file</span>
                <span><strong>{savedCount}</strong> already added</span>
                <span><strong>{total - savedCount}</strong> not added yet</span>
                <span className="import-summary__actions">
                  <button type="button" className="btn-outline btn-outline--sm" onClick={() => fileRef.current?.click()}>Upload another file</button>
                  <button type="button" className="btn-outline btn-outline--sm" onClick={onClear}>Clear list</button>
                </span>
              </div>
              {problem && <p className="case-judge-hint case-judge-hint--none u-mb-6" role="alert">{problem}</p>}

              <div className="modal__toolbar">
                <div className="import-bar__row">
                  <div className="import-filters" role="group" aria-label="Status">
                    {[['pending', 'Pending'], ['decided', 'Decided'], ['all', 'All']].map(([value, label]) => (
                      <button aria-pressed={!!(status === value)}
                        key={value}
                        type="button"
                        className={`case-filter-btn${status === value ? ' case-filter-btn--active' : ''}`}
                        onClick={() => { setStatus(value); setShown(PAGE); if (value === 'decided') { setWhen('all'); setRange('all') } }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className="import-filters__check">
                    <input type="checkbox" checked={onlyNew} onChange={e => { setOnlyNew(e.target.checked); setShown(PAGE) }} />
                    Hide cases already added
                  </label>
                </div>

                <div className="import-chiprow" role="group" aria-label="Case type">
                  <span className="import-chiprow__label">Case type</span>
                  <div className="import-chips">
                    <button type="button" aria-pressed={category === 'all'} className={`case-filter-btn${category === 'all' ? ' case-filter-btn--active' : ''}`}
                      onClick={() => { setCategory('all'); setShown(PAGE) }}>All ({base.length})</button>
                    {IMPORT_CATEGORIES.filter(c => counts[c.key] || c.key === category).map(c => (
                      <button key={c.key} type="button" aria-pressed={category === c.key} className={`case-filter-btn${category === c.key ? ' case-filter-btn--active' : ''}`}
                        onClick={() => { setCategory(c.key); setShown(PAGE) }}>{c.label} ({counts[c.key] || 0})</button>
                    ))}
                  </div>
                </div>

                {showWhen && (
                  <>
                    <div className="import-chiprow" role="group" aria-label="Next hearing">
                      <span className="import-chiprow__label">Next hearing</span>
                      <div className="import-chips">
                        {HEARING_CHIPS.filter(c => c.key === 'all' || c.key === 'upcoming' || whenCounts[c.key] || when === c.key).map(c => (
                          <button key={c.key} type="button" aria-pressed={when === c.key} className={`case-filter-btn${when === c.key ? ' case-filter-btn--active' : ''}`}
                            onClick={() => { setWhen(c.key); setRange('all'); setShown(PAGE) }}>{c.label} ({whenCounts[c.key] || 0})</button>
                        ))}
                      </div>
                    </div>
                    {when === 'upcoming' && (
                      <div className="import-chiprow" role="group" aria-label="How soon">
                        <span className="import-chiprow__label">How soon</span>
                        <div className="import-chips">
                          {RANGE_CHIPS.filter(c => c.key === 'all' || rangeCounts[c.key] || range === c.key).map(c => (
                            <button key={c.key} type="button" aria-pressed={range === c.key} className={`case-filter-btn${range === c.key ? ' case-filter-btn--active' : ''}`}
                              onClick={() => { setRange(c.key); setShown(PAGE) }}>{c.label} ({rangeCounts[c.key] || 0})</button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                <SearchInput
                  placeholder="Search by party name, case number, CNR or court"
                  value={query}
                  onChange={v => { setQuery(v); setShown(PAGE) }}
                />
              </div>

              {visible.length === 0 && <p className="case-parties__hint">No cases match these choices.</p>}

              <div className="client-selected-list">
                {visible.slice(0, shown).map(i => {
                  const have = saved.has(i.cnr)
                  return (
                    <div key={i.cnr} className="client-selected import-row">
                      <div className="client-selected__info">
                        <p className="client-selected__name">
                          {i.petitioner || '—'} <span className="import-row__vs">v.</span> {i.respondent || '—'}
                          <span className="client-selected__tag client-selected__tag--muted">{categoryLabel(i.category)}</span>
                          {!i.pending && <span className="client-selected__tag client-selected__tag--muted">{i.disposal || 'Decided'}</span>}
                        </p>
                        <p className="client-selected__email">
                          {[i.type && `${i.type}${i.caseNo ? ` ${i.caseNo}` : ''}`, i.court, i.room].filter(Boolean).join(' · ')}
                        </p>
                        <p className="client-selected__email">
                          CNR {i.cnr}
                          {i.pending && i.nextDate ? ` · Next hearing ${formatDisplayDate(i.nextDate)}` : ''}
                          {!i.pending && i.decisionDate ? ` · Decided ${formatDisplayDate(i.decisionDate)}` : ''}
                          {i.pending && i.purpose ? ` · ${i.purpose}` : ''}
                        </p>
                      </div>
                      <div className="client-selected__actions">
                        {have
                          ? <span className="client-selected__tag">Added</span>
                          : <button type="button" className="btn-gold btn-outline--sm" onClick={() => onAdd(i)}>Add</button>}
                      </div>
                    </div>
                  )
                })}
              </div>

              <AutoLoad onLoad={() => setShown(n => n + PAGE)} active={visible.length > shown} depKey={shown} />
            </>
          )}
        </div>
      </div>
    </ModalPortal>
  )
}
