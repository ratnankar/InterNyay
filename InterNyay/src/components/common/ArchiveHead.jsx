export default function ArchiveHead({ level, open, label, count, onToggle }) {
  return (
    <button
      type="button"
      className={`archive__head archive__head--${level}`}
      aria-expanded={open}
      onClick={onToggle}
    >
      <span className={`archive__chevron${open ? ' archive__chevron--open' : ''}`} aria-hidden="true" />
      <span className="archive__label">{label}</span>
      <span className="archive__count">{count}</span>
    </button>
  )
}
