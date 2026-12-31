import { Component } from 'react'
import ErrorPage from './ErrorPage'
import { isChunkError, reloadOnce } from '../../utils/chunkError'

export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error) {
    console.error(error)
    if (isChunkError(error)) reloadOnce()
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null })
  }

  retry = () => this.setState({ error: null })

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    if (this.props.fallback !== undefined) return this.props.fallback

    return (
      <ErrorPage
        embedded
        icon="warning"
        title="This page could not be shown"
        message="Something interrupted the page for a moment. Trying again usually fixes it."
        details={String(error?.message || '').slice(0, 400) || undefined}
      >
        <button type="button" className="btn-gold" onClick={this.retry}>Try again</button>
        <button type="button" className="btn-outline" onClick={() => window.location.reload()}>Reload</button>
      </ErrorPage>
    )
  }
}
