import Icon from './Icon'
import { JudgeRows, Loading } from './Skeletons'

export function LoadingRows() {
  return (
    <Loading><JudgeRows n={4} /></Loading>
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
