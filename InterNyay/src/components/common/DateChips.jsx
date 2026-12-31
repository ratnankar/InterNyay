import { parseDateList } from '../../utils/rosterUtils'
import { formatDay } from '../../utils/dateUtils'

export default function DateChips({ value, tone }) {
  const { dates } = parseDateList(value)

  if (dates.length === 0) return <span className="qa-muted">—</span>

  return (
    <div className="qa-chips">
      {dates.map(d => (
        <span key={d} className={`qa-chip qa-chip--${tone}`}>{formatDay(d)}</span>
      ))}
    </div>
  )
}
