import Icon from './Icon'

export default function CardStrip({ label, value }) {
  return (
    <div className="case-card__hearing case-card__hearing--none">
      <span className="case-card__hearing-icon" aria-hidden="true"><Icon name="calendar" /></span>
      <div className="case-card__hearing-text">
        <p className="case-card__hearing-label">{label}</p>
        <p className="case-card__hearing-date">{value}</p>
      </div>
    </div>
  )
}
