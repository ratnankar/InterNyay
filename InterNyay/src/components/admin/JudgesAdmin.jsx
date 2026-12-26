import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { sessionStore } from '../../utils/sessionStore'
import MissingInfoAdmin from './MissingInfoAdmin'
import JudgeProfilesAdmin from './JudgeProfilesAdmin'
import ListingAdmin from './ListingAdmin'
import useSessionState from '../../hooks/useSessionState'

// Judges List admin, in two sections (Listing first, then Judges):
//   Listing = the court seats (court, court no., contacts, jurisdiction), each always with a judge
//   Judges  = the judges themselves (name and photo only)
// Changing a judge happens on a listing and keeps the whole court history
export default function JudgesAdmin() {
  const [section, setSection] = useSessionState('admin_judges_section', 'listing')
  // What Missing info asked the Listing section to open: { id } or { place }
  const { currentUser } = useApp()
  const [open, setOpen] = useState(null)
  const openListing = request => { setOpen(request); setSection('listing') }

  return (
    <>
      <div className="admin__subtabs admin__level3">
        {[['listing', 'Listing'], ['judges', 'Judges'], ['missing', 'Missing info']].map(([id, label]) => (
          <button key={id} type="button" aria-pressed={section === id}
            className={`admin__subtab${section === id ? ' admin__subtab--active' : ''}`} onClick={() => setSection(id)}>
            {label}
          </button>
        ))}
      </div>

      {section === 'listing' && <ListingAdmin open={open} onOpened={() => setOpen(null)} onFinished={() => setSection('missing')} />}
      {section === 'judges' && <JudgeProfilesAdmin />}
      {section === 'missing' && (
        <MissingInfoAdmin
          onOpenListing={id => openListing({ id })}
          onAddListing={place => openListing({ place })}
          onOpenJudges={name => { sessionStore.set(`${currentUser?.id ?? 'guest'}:admin_profiles_search`, name); setSection('judges') }}
        />
      )}
    </>
  )
}
