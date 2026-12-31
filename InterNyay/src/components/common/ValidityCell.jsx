import { validityStatus, validityText } from '../../utils/rosterUtils'

const STATUS_LABEL = { active: 'Active', upcoming: 'Upcoming', expired: 'Expired' }

export default function ValidityCell({ entry }) {
  const text = validityText(entry)
  if (!text) return <span className="qa-muted">—</span>

  const status = validityStatus(entry)

  return (
    <div className="qa-validity">
      <span>{text}</span>
      <span className={`qa-status qa-status--${status}`}>{STATUS_LABEL[status]}</span>
    </div>
  )
}
