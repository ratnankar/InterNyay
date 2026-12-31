import { CASE_STATUS_OPTIONS } from '../../constants/data'

const slug = status => String(status).toLowerCase().replace(/[^a-z0-9]+/g, '-')

export default function CaseStatusSelect({ status, onChange, id }) {
  const current = status || 'Pending'
  const options = CASE_STATUS_OPTIONS.includes(current)
    ? CASE_STATUS_OPTIONS
    : [current, ...CASE_STATUS_OPTIONS]

  return (
    <div className="case-status" onClick={e => e.stopPropagation()}>
      <span className="case-status__label" id={id ? `${id}-label` : undefined}>Status</span>
      <div
        id={id}
        className="case-status__group"
        role="radiogroup"
        aria-labelledby={id ? `${id}-label` : undefined}
      >
        {options.map(option => {
          const selected = option === current
          const cls = [
            'case-status__option',
            `case-status__option--${slug(option)}`,
            selected ? 'case-status__option--selected' : '',
          ].filter(Boolean).join(' ')

          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              className={cls}
              onClick={() => { if (!selected) onChange(option) }}
            >
              {option}
            </button>
          )
        })}
      </div>
    </div>
  )
}
