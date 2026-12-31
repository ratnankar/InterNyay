import { useEffect, useMemo, useRef, useState } from 'react'
import useFieldToggle from '../../hooks/useFieldToggle'
import FloatingList, { inFloatingList } from '../common/FloatingList'
import usePoliceDirectory from '../../hooks/usePoliceDirectory'
import { buildStationIndex, districtOptions, searchStations } from '../../utils/policeDirectory'
import Dropdown from '../common/Dropdown'

import Icon from '../common/Icon'
const MAX_RESULTS = 12

const splitStations = value =>
  String(value || '').split(',').map(s => s.trim()).filter(Boolean)

export default function PoliceStationPicker({ label = 'Jurisdiction', value, onChange, hint }) {
  const { directory } = usePoliceDirectory()
  const index   = useMemo(() => buildStationIndex(directory), [directory])
  const options = useMemo(() => districtOptions(directory),   [directory])

  const stations = useMemo(() => splitStations(value), [value])
  const chosen = useMemo(() => new Set(stations.map(s => s.toLowerCase())), [stations])

  const [query,      setQuery]      = useState('')
  const [districtId, setDistrictId] = useState('all')
  const [open,       setOpen]       = useState(false)
  const toggleProps = useFieldToggle(open, setOpen)
  const [active,     setActive]     = useState(0)
  const fieldRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onDown = e => { if (fieldRef.current && !fieldRef.current.contains(e.target) && !inFloatingList(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [open])

  const all     = useMemo(() => searchStations(index, query, districtId), [index, query, districtId])
  const results = useMemo(() => all.filter(e => !chosen.has(e.station.toLowerCase())), [all, chosen])
  const shown   = results.slice(0, MAX_RESULTS)

  const typed = query.trim()
  const canAddTyped = typed.length > 1 && !chosen.has(typed.toLowerCase())
    && !all.some(e => e.station.toLowerCase() === typed.toLowerCase())

  const commit = names => onChange([...stations, ...names.filter(n => !chosen.has(n.toLowerCase()))].join(', '))

  function add(name) {
    commit([name])
    setQuery('')
    setActive(0)
    setOpen(false)
  }

  function remove(name) {
    onChange(stations.filter(s => s !== name).join(', '))
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive(i => Math.min(i + 1, Math.max(shown.length - 1, 0))) }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (shown[active]) add(shown[active].station)
      else if (canAddTyped) add(typed)
    }
  }

  const canAddAll = results.length > 0 && results.length <= 60 && (districtId !== 'all' || typed)

  return (
    <div className="form-group picker">
      <label className="form-label">{label}{stations.length ? ` (${stations.length})` : ''}</label>

      {stations.length > 0 && (
        <div className="picker__chips">
          {stations.map(s => (
            <span className="picker__chip" key={s}>
              <span className="picker__chip-text">{s}</span>
              <button type="button" className="picker__chip-x" onClick={() => remove(s)} aria-label={`Remove ${s}`}><Icon name="close" /></button>
            </span>
          ))}
          <button type="button" className="btn-outline btn-outline--sm" onClick={() => onChange('')}>Clear all</button>
        </div>
      )}

      <div className="picker__field" ref={fieldRef}>
        <div className="picker__row">
          <input aria-label="Search police station — e.g. Saket, Kalkaji, 110017"
            className="form-input"
            type="search"
            value={query}
            placeholder="Search police station — e.g. Saket, Kalkaji, 110017"
            autoComplete="off"
            onChange={e => { setQuery(e.target.value); setOpen(true); setActive(0) }}
            {...toggleProps}
            onKeyDown={onKeyDown}
          />
          <Dropdown
            className="form-input picker__district"
            value={districtId}
            onChange={e => { setDistrictId(e.target.value); setOpen(true); setActive(0) }}
            aria-label="Police district"
          >
            {options.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Dropdown>
        </div>

        {open && (
          <FloatingList className="picker__list" role="listbox">
            <div className="picker__list-head">
              <button type="button" className="picker__close" onClick={() => setOpen(false)}><Icon name="close" /> Close</button>
            </div>

            {canAddAll && (
              <button
                type="button"
                className="picker__option"
                onClick={() => { commit(results.map(r => r.station)); setQuery(''); setOpen(false) }}
              >
                <strong>＋ Add all {results.length} shown</strong>
                <span className="picker__option-sub">
                  {districtId !== 'all' ? options.find(d => String(d.id) === String(districtId))?.name + ' district' : `matching “${typed}”`}
                </span>
              </button>
            )}

            {shown.map((e, i) => (
              <button
                type="button"
                key={e.key}
                role="option"
                aria-selected={i === active}
                className={`picker__option${i === active ? ' picker__option--active' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => add(e.station)}
              >
                <strong>PS {e.station}</strong>
                <span className="picker__option-sub">{e.district} District · {e.subDivision} Sub-Division</span>
              </button>
            ))}

            {canAddTyped && (
              <button type="button" className="picker__option" onClick={() => add(typed)}>
                ＋ Add “{typed}” as typed
                <span className="picker__option-sub">Not in the police directory</span>
              </button>
            )}

            {shown.length === 0 && !canAddTyped && (
              <div className="picker__empty">
                {all.length > 0 ? 'Every matching station is already added.' : 'No police station matches that search.'}
              </div>
            )}

            {results.length > shown.length && (
              <div className="picker__empty">Showing {shown.length} of {results.length} — type more to narrow down.</div>
            )}
          </FloatingList>
        )}
      </div>

      {hint && <p className="admin__hint">{hint}</p>}
    </div>
  )
}
