import Icon from './Icon'

export function LoadingRows() {
  return (
    <div className="qa-skeleton-wrap">
      {[1,2,3].map(i => <div key={i} className="qa-skeleton-row" />)}
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="qa-error-state">
      <span><Icon name="warning" /> {message || 'Failed to load data.'}</span>
      <button type="button" className="qa-retry-btn" onClick={onRetry}>Retry</button>
    </div>
  )
}
