import { useEffect, useMemo, useRef, useState } from 'react'
import useFieldToggle from '../../hooks/useFieldToggle'
import FloatingList, { inFloatingList } from './FloatingList'
import usePoliceDirectory from '../../hooks/usePoliceDirectory'
import { buildStationIndex, searchStations } from '../../utils/policeDirectory'

const MAX_RESULTS = 10

export default function PoliceStationInput({ value, onChange, placeholder, maxLength = 255 }) {
  const { directory, loading, error } = usePoliceDirectory()
  const index = useMemo(() => buildStationIndex(directory), [directory])

  const [open, setOpen] = useState(false)
  const toggleProps = useFieldToggle(open, setOpen)
  const [active, setActive] = useState(-1)
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const onDown = e => {
      if (boxRef.current && !boxRef.current.contains(e.target) && !inFloatingList(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [open])

  const text = value || ''
  const matches = useMemo(() => searchStations(index, text, 'all'), [index, text])
  const shown = matches.slice(0, MAX_RESULTS)

  function pick(station) {
    onChange(station)
    setOpen(false)
    setActive(-1)
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' || e.key === 'Tab') { setOpen(false); return }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive(i => Math.min(i + 1, shown.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(i => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && open && shown[active]) {
      e.preventDefault()
      pick(shown[active].station)
    }
  }

  return (
    <div className="picker__field" ref={boxRef}>
      <input
        className="form-input"
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        value={text}
        onChange={e => { onChange(e.target.value); setOpen(true); setActive(-1) }}
        {...toggleProps}
        onKeyDown={onKeyDown}
      />

      {open && (
        <FloatingList className="picker__list" role="listbox">
          {loading && !directory && (
            <div className="picker__empty">Loading police stations…</div>
          )}

          {error && !directory && (
            <div className="picker__empty">The police directory could not be loaded — type the station name.</div>
          )}

          {shown.map((e, i) => (
            <button
              type="button"
              key={e.key}
              role="option"
              aria-selected={i === active}
              className={`picker__option${i === active ? ' picker__option--active' : ''}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(e.station)}
            >
              <strong>PS {e.station}</strong>
              <span className="picker__option-sub">{e.district} District · {e.subDivision} Sub-Division</span>
            </button>
          ))}

          {directory && shown.length === 0 && (
            <div className="picker__empty">
              No station in the directory matches “{text.trim()}” — it will be saved as typed.
            </div>
          )}

          {matches.length > shown.length && (
            <div className="picker__empty">
              Showing {shown.length} of {matches.length} — keep typing to narrow down.
            </div>
          )}
        </FloatingList>
      )}
    </div>
  )
}
