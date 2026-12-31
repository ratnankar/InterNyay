import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../context/AppContext'
import { copyText } from '../../utils/clipboard'

import Icon from './Icon'
export default function CopyButton({ text, label = 'Copy', title = 'Copy link', className = 'qa-copy-btn' }) {
  const { addToast } = useApp()
  const [copied, setCopied] = useState(false)
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  async function handleClick(e) {
    e.stopPropagation()
    const ok = await copyText(text)

    if (!ok) {
      addToast('Could not copy — please select the link and copy it manually', 'error')
      return
    }

    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), 1800)
  }

  return (
    <button
      type="button"
      className={`${className}${copied && className === 'qa-copy-btn' ? ' qa-copy-btn--done' : ''}`}
      onClick={handleClick}
      title={title}
      aria-label={title}
    >
      {copied ? <><Icon name="check" /> Copied</> : <><Icon name="copy" /> {label}</>}
    </button>
  )
}
