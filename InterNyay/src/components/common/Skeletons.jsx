const times = (n, render) => Array.from({ length: n }, (_, i) => render(i))

export function Bar({ w = 60, className = '' }) {
  return <span className={`sk-bar sk-w${w}${className ? ` ${className}` : ''}`} />
}

export function Btn({ className = 'btn-outline', w = 60 }) {
  return <button type="button" tabIndex={-1} className={`${className} sk-btn`}><Bar w={w} className="sk-bar--text" /></button>
}

export function Field() {
  return <span className="form-input sk-field"><Bar w={30} /></span>
}

export function SearchField() {
  return (
    <div className="doc-search-wrap">
      <span className="form-input doc-search-input sk-field"><Bar w={30} /></span>
    </div>
  )
}

export function Select({ label = false, wrapperClassName = 'sort-control' }) {
  const field = <div className="picker__field dropdown"><span className="form-input dropdown__input sk-field"><Bar w={50} /></span></div>
  if (!wrapperClassName) return field
  return <div className={wrapperClassName}>{label && <label><Bar w={99} className="sk-bar--label" /></label>}{field}</div>
}

export function Loading({ label = 'Loading', children }) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      <div className="skeleton__body" aria-hidden="true" inert="">{children}</div>
    </div>
  )
}

function Facts({ n }) {
  return (
    <div className="facts">
      <dl className="facts__grid">
        {times(n, i => <div key={i} className="facts__item"><dt className="facts__label"><Bar w={40} /></dt><dd className="facts__value"><Bar w={i % 2 ? 60 : 80} /></dd></div>)}
      </dl>
    </div>
  )
}

export function CaseCards({ n = 4, view = 'cards', facts = 11 }) {
  const cards = !view || view === 'cards'
  return times(cards ? n : n * 2, i => (
    <div key={i} className={`card case-card skeleton${view ? ` case-card--${view}` : ''}`} aria-hidden="true">
      <div className="case-card__header">
        <div className="case-card__left">
          <div className="case-card__meta-row"><span className="sk-chip" /></div>
          <h3 className="case-card__title"><Bar w={i % 2 ? 50 : 60} /></h3>
          {cards && <p className="case-card__ids"><Bar w={40} /></p>}
          {cards ? <Facts n={facts} /> : <dl className="case-brief">{times(3, f => <div key={f} className="case-brief__item"><dt><Bar w={40} /></dt><dd><Bar w={70} /></dd></div>)}</dl>}
        </div>
        <div className="case-card__hearing case-card__hearing--none">
          <span className="case-card__hearing-icon" />
          <div className="case-card__hearing-text"><p className="case-card__hearing-label"><Bar w={99} className="sk-bar--hearing" /></p></div>
        </div>
      </div>
    </div>
  ))
}

export function ClientCards({ n = 6 }) {
  return times(n, i => (
    <div key={i} className="card client-card skeleton" aria-hidden="true">
      <div className="client-card__header">
        <div className="client-card__avatar" />
        <div className="sk-grow">
          <p className="client-card__name"><Bar w={60} /></p>
          <p className="client-card__relation"><Bar w={50} /></p>
          <span className="sk-chip" />
        </div>
      </div>
      <div className="client-card__info">
        {[50, 30, 80].map(w => <p key={w} className="client-card__info-row"><Bar w={w} /></p>)}
      </div>
      <div className="client-card__recent">
        <p className="client-card__recent-title"><Bar w={70} /></p>
        <p className="client-card__recent-meta"><Bar w={50} /></p>
      </div>
      <div className="client-card__footer"><span className="sk-chip" /><span className="sk-chip" /></div>
    </div>
  ))
}

export function DocGroups({ n = 7 }) {
  return times(n, i => (
    <div key={i} className="card doc-group">
      <div className="doc-group__header">
        <div className="sk-grow">
          <p className="doc-group__case-name"><Bar w={i % 2 ? 30 : 20} /></p>
          <p className="doc-group__meta"><Bar w={30} /> <span className="sk-chip sk-chip--wide" /></p>
        </div>
        <div className="doc-group__actions"><Btn className="btn-outline btn-outline--sm" w={99} /></div>
      </div>
    </div>
  ))
}

export function FormCards({ n = 4 }) {
  return (
    <div className="form-template-grid">
      {times(n, i => (
        <div key={i} className="form-template-card">
          <div className="form-template-card__header"><h3 className="form-template-card__title"><Bar w={99} className="sk-bar--name" /></h3></div>
          <p className="form-template-card__desc"><Bar w={70} /></p>
          <div className="form-template-card__actions">
            <div className="form-template-card__row"><Btn /><Btn /><Btn /></div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function TodoItems({ n = 5 }) {
  return (
    <div className="todo-list">
      {times(n, i => (
        <div key={i} className="todo-item">
          <div className="todo-item__checkbox"><span className="sk-box" /></div>
          <div className="todo-item__content">
            <div className="todo-item__header"><h4 className="todo-item__title"><Bar w={99} className="sk-bar--name" /></h4></div>
            <p className="todo-item__desc"><Bar w={i % 2 ? 30 : 40} /></p>
            <div className="todo-item__footer"><span className="sk-chip" /><span className="sk-chip" /></div>
          </div>
          <div className="todo-item__actions">{times(3, a => <span key={a} className="btn-icon"><i className="sk-box" /></span>)}</div>
        </div>
      ))}
    </div>
  )
}

export function HearingCards({ n = 4 }) {
  return (
    <>
      <div className="hearings-court">
        <span className="hearings-court__icon" />
        <span className="hearings-court__name"><Bar w={99} className="sk-bar--court" /></span>
      </div>
      {times(n, i => (
        <div key={i} className="hearing-card">
          <div className="hearing-row">
            <div className="hearing-row__body">
              <div className="hearing-row__heading"><Bar w={i % 2 ? 50 : 60} /></div>
              <div className="hearing-row__chips"><span className="sk-chip" /><span className="sk-chip sk-chip--wide" /><span className="sk-chip" /></div>
              <p className="hearing-row__judge"><Bar w={30} /></p>
              <p className="hearing-row__vc"><Bar w={40} /></p>
            </div>
            <div className="hearing-row__side"><span className="sk-avatar" /><span className="sk-chip" /></div>
          </div>
        </div>
      ))}
    </>
  )
}

export function NotificationRows({ n = 4 }) {
  return (
    <div className="notif-list">
      {times(n, i => (
        <div key={i} className="notif-row">
          <div className="notif-row__body">
            <div className="notif-row__meta"><span className="notif-row__source"><Bar w={99} className="sk-bar--court" /></span></div>
            <p className="notif-row__title"><Bar w={i % 2 ? 60 : 90} /></p>
            <span className="notif-row__time"><Bar w={99} className="sk-bar--name" /></span>
          </div>
        </div>
      ))}
    </div>
  )
}

export function NotificationArchive({ n = 4 }) {
  return (
    <div className="archive">
      <section className="archive__year">
        <div className="archive__head archive__head--year"><Bar w={10} /></div>
        <div className="archive__body">
          <div className="archive__month">
            <div className="archive__head archive__head--month"><Bar w={10} /></div>
            <div className="archive__body">
              <div className="notif-page__list">
                {times(n, i => (
                  <div key={i} className="card notif-card">
                    <div className="notif-card__body">
                      <div className="notif-card__meta"><Bar w={20} /></div>
                      <h3 className="notif-card__title"><Bar w={i % 2 ? 40 : 60} /></h3>
                      <span className="notif-row__time"><Bar w={99} className="sk-bar--name" /></span>
                      <p className="notif-card__message"><Bar w={50} /></p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

export function TableRows({ n = 4, cols = 6, cards = true }) {
  return (
    <div className={`sk-table${cards ? ' sk-table--cards' : ''}`}>
      <div className="sk-table__row sk-table__row--head">{times(cols, c => <span key={c}><Bar w={50} /></span>)}</div>
      {times(n, r => <div key={r} className="sk-table__row">{times(cols, c => <span key={c}><Bar w={(r + c) % 2 ? 60 : 80} /></span>)}</div>)}
    </div>
  )
}

export function PersonRows({ n = 2 }) {
  return (
    <ul className="attendance-rows">
      {times(n, i => (
        <li key={i} className="attendance-row">
          <div className="attendance-row__who"><span className="attendance-avatar" /><p className="attendance-row__name"><Bar w={99} className="sk-bar--court" /></p></div>
          <div className="attendance-status"><span className="sk-pill" /></div>
        </li>
      ))}
    </ul>
  )
}

export function AssociateRows({ n = 2 }) {
  return (
    <ul className="associate-list">
      {times(n, i => (
        <li key={i} className="associate-list__item">
          <div className="sk-grow"><p className="associate-list__name"><Bar w={30} /></p><p className="associate-list__meta"><Bar w={60} /></p></div>
          <Btn className="btn-outline btn-outline--sm" w={99} />
        </li>
      ))}
    </ul>
  )
}

export function MessageRows({ n = 2 }) {
  return (
    <ul className="contact-history__list">
      {times(n, i => (
        <li key={i} className="contact-history__item">
          <div className="contact-history__head">
            <span className="contact-history__top"><span className="contact-history__subject"><Bar w={99} className="sk-bar--name" /></span></span>
            <span className="contact-history__meta"><Bar w={60} /></span>
          </div>
        </li>
      ))}
    </ul>
  )
}

export function MonthGrid() {
  return (
    <>
      <div className="calendar__header">
        <span className="calendar__month-label"><Bar w={99} className="sk-bar--court" /></span>
        <div className="calendar__nav"><Btn className="btn-outline calendar__nav-btn" /><Btn className="btn-outline calendar__nav-btn" /></div>
      </div>
      <div className="calendar__dow-grid">{times(7, i => <div key={i} className="calendar__dow"><Bar w={50} /></div>)}</div>
      <div className="calendar__days-grid">{times(42, i => <div key={i} className="sk-day"><i /></div>)}</div>
      <div className="calendar__legend">{times(4, i => <span key={i} className="calendar__legend-item"><Bar w={99} className="sk-bar--label" /></span>)}</div>
    </>
  )
}

export function JudgeRows({ n = 3 }) {
  return times(n, i => (
    <div key={i} className="qa-row">
      <div className="qa-row__left"><span className="sk-avatar" /><div className="sk-grow"><p><Bar w={30} /></p><p><Bar w={50} /></p></div></div>
      <div className="qa-row__tags"><span className="sk-chip" /></div>
    </div>
  ))
}
