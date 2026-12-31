import { Fragment } from 'react'

const LINK_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"']+|[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}\b/gi
const BARE_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:[a-z0-9-]+\.)+(?:gov\.in|nic\.in|co\.in|ac\.in|org\.in|in|com|org|net|edu)(?:\/[^\s<>"']*)?(?![a-z0-9@-])|[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}\b/gi
const TRAILING = /[.,;:!?)\]}]+$/

export default function Linkify({ text, className = 'qa-link notif-link', bare = false }) {
  const value = String(text ?? '')
  const parts = []
  let last = 0

  for (const match of value.matchAll(bare ? BARE_PATTERN : LINK_PATTERN)) {
    let found = match[0]
    const isMail = /^[^\s/]+@[^\s/]+$/.test(found)
    if (!isMail) {
      const trail = found.match(TRAILING)
      if (trail) found = found.slice(0, -trail[0].length)
    }
    if (!found) continue

    if (match.index > last) parts.push(value.slice(last, match.index))
    const href = isMail ? `mailto:${found}` : /^https?:\/\//i.test(found) ? found : `https://${found}`
    parts.push(
      <a
        key={match.index}
        className={className}
        href={href}
        {...(isMail ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
        onClick={e => e.stopPropagation()}
        onKeyDown={e => e.stopPropagation()}
      >
        {found}
      </a>
    )
    last = match.index + found.length
  }

  if (last < value.length) parts.push(value.slice(last))
  return parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)
}
