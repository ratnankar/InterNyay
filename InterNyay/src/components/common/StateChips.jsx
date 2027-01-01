export default function StateChips({ states, value, onPick, className = 'qa-filter-row' }) {
  if (states.length < 2) return null
  return (
    <div className={className} data-hscroll role="group" aria-label="State">
      {states.map(s => (
        <button
          key={s}
          type="button"
          aria-pressed={value === s}
          className={`qa-filter-btn${value === s ? ' active' : ''}`}
          onClick={() => onPick(s)}
        >{s}</button>
      ))}
    </div>
  )
}
