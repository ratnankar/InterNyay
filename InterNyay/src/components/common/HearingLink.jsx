import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../context/AppContext'
import { copyText } from '../../utils/clipboard'
import Icon from './Icon'

export function hearingHref(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  if (/^[a-z][a-z0-9+.-]*:/i.test(text)) return text
  return `https://${text.replace(/^\/+/, '')}`
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export default function HearingLink({ href, empty = '—' }) {
  const { addToast } = useApp()
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)
  const url = hearingHref(href)

  useEffect(() => () => clearTimeout(timer.current), [])

  if (!url) return <span className="qa-muted">{empty}</span>

  async function handleCopy(e) {
    e.stopPropagation()
    const ok = await copyText(url)
    if (!ok) {
      addToast('Could not copy — please select the link and copy it manually', 'error')
      return
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }

  return (
    <span className="hearing-link">
      <a
        className="hearing-link__join"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        title={`Open ${hostOf(url)} in a new tab`}
        onClick={e => e.stopPropagation()}
      >
        <Icon name="video" />
        <span>Join hearing</span>
      </a>
      <button
        type="button"
        className={`hearing-link__copy${copied ? ' hearing-link__copy--done' : ''}`}
        onClick={handleCopy}
        title={copied ? 'Link copied' : 'Copy hearing link'}
        aria-label={copied ? 'Link copied' : 'Copy hearing link'}
      >
        <Icon name={copied ? 'check' : 'copy'} />
      </button>
      <span className="hearing-link__status" role="status" aria-live="polite">{copied ? 'Link copied' : ''}</span>
    </span>
  )
}
