import Icon from '../common/Icon'

// Turning symbol shown while something is being read from eCourts
export function Fetching({ children = 'Fetching…', className = '' }) {
  return (
    <span className={`ecs-fetching ${className}`.trim()} role="status">
      <Icon name="refresh" className="icon--spin" /> {children}
    </span>
  )
}

export function FieldLabel({ text, busy, saved }) {
  return (
    <span className="form-label ecs-label">
      {text}
      {busy && <Fetching>{saved ? 'Refreshing…' : 'Fetching…'}</Fetching>}
    </span>
  )
}

const when = at => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

// Says that what is on screen is a saved copy, and what is happening to it
export function SavedNote({ item, working, captcha }) {
  if (!item?.stale) return null
  const saved = `Showing the copy saved on ${when(item.savedAt)}.`
  if (captcha) return <p className="ecs-saved">{saved} Type the CAPTCHA to refresh it.</p>
  if (working) return <p className="ecs-saved"><Fetching>{saved} Refreshing…</Fetching></p>
  return <p className="ecs-saved">{saved} It has not been refreshed, search again for the latest.</p>
}
