import { CNR_PARTS, ECOURT_GUIDE } from '../../constants/ecourtGuide'
import Chevron from '../common/Chevron'
import Icon from '../common/Icon'

export function Picks({ title, items }) {
  if (!items.length) return null
  return (
    <section className="ecs-recent">
      <h2 className="ecs-recent__title">{title}</h2>
      <ul className="ecs-recent__list">
        {items.map(item => (
          <li key={item.key}>
            <button type="button" className="ecs-recent__item" onClick={item.onPick}>
              <Icon name={item.icon} />
              <span className="ecs-recent__text"><strong>{item.title}</strong><span>{item.note}</span></span>
              <Chevron dir="right" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function SearchGuide({ mode }) {
  const guide = ECOURT_GUIDE[mode]
  if (!guide) return null
  return (
    <section className="card ecs-card ecs-guide">
      <h2 className="ecs-title">{guide.title}</h2>
      <ol className="ecs-guide__steps">
        {guide.steps.map(step => <li key={step}>{step}</li>)}
      </ol>
      {mode === 'cnr' && (
        <ul className="ecs-guide__cnr" aria-label="Parts of the CNR number DLND020047882015">
          {CNR_PARTS.map(([value, label]) => <li key={label}><strong>{value}</strong><span>{label}</span></li>)}
        </ul>
      )}
    </section>
  )
}
