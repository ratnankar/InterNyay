import { useMemo } from 'react'
import { useCourts, groupCourtsByState } from '../../constants/courts'

export default function CourtPreferencePicker({ value = [], onChange, disabled = false }) {
  const { rows, loaded } = useCourts()

  const { courts, highCourts } = useMemo(() => {
    const district = new Map()
    const high = new Map()
    rows.forEach(r => {
      if (r.building || r.floor || r.courtNo) return
      if (r.highCourt) high.set(r.court, [...(high.get(r.court) || []), r.id])
      else if (r.district) district.set(r.court, [...(district.get(r.court) || []), r.id])
    })
    return { courts: [...district.entries()], highCourts: [...high.entries()] }
  }, [rows])

  const chosen = new Set(value)
  const isChosen = ids => ids.some(id => chosen.has(id))

  const toggle = ids => {
    if (disabled) return
    if (isChosen(ids)) onChange(value.filter(v => !ids.includes(v)))
    else onChange([...value, ...ids.filter(id => !chosen.has(id))])
  }

  if (!loaded) return <p className="profile-note">Loading courts…</p>
  if (!courts.length && !highCourts.length) return <p className="profile-note">No courts are listed yet.</p>

  const chip = ([name, ids], label) => {
    const on = isChosen(ids)
    return (
      <button
        key={name}
        type="button"
        className={`qa-filter-btn court-pref__chip${on ? ' active' : ''}`}
        aria-pressed={on}
        disabled={disabled}
        onClick={() => toggle(ids)}
      >{on ? '✓ ' : ''}{label}</button>
    )
  }

  return (
    <div className="court-pref">
      {groupCourtsByState(courts.map(c => c[0])).map(([state, names]) => (
        <div key={state || 'district'} className="court-pref__group">
          <p className="court-pref__court">{state ? `${state} District Courts` : 'District Courts'}</p>
          <div className="court-pref__chips">
            {names.map(name => chip(courts.find(c => c[0] === name), name))}
          </div>
        </div>
      ))}
      {highCourts.length > 0 && (
        <div className="court-pref__group">
          <p className="court-pref__court">High Courts</p>
          <div className="court-pref__chips">{highCourts.map(c => chip(c, c[0]))}</div>
        </div>
      )}
    </div>
  )
}
