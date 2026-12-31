import Linkify from './Linkify'

const isEmpty = v => v === '' || v == null

export default function Facts({ items, detail = false }) {
  return (
    <div className={`facts${detail ? ' facts--detail' : ''}`}>
      <dl className="facts__grid">
        {items.map(({ label, value, mono, wide, pending, action }) => (
          <div key={label} className={`facts__item${wide ? ' facts__item--wide' : ''}`}>
            <dt className="facts__label">{label}</dt>
            <dd className={`facts__value${mono ? ' facts__value--mono' : ''}${isEmpty(value) ? ' facts__value--empty' : ''}`}
              title={!detail && typeof value === 'string' ? value : undefined}>
              {pending ? '\u00a0' : isEmpty(value) ? '—' : detail && typeof value === 'string' ? <Linkify text={value} /> : value}
              {action}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
