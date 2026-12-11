import { Suspense, useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { caseClientIds, caseHasClient, latestCase } from '../utils/caseClients'
import { relationText } from '../utils/clientMatch'
import { caseNatureOf } from '../utils/caseClassification'
import Dropdown from '../components/common/Dropdown'
import ImageViewer from '../components/common/ImageViewer'

import Icon from '../components/common/Icon'
import useSeeMore from '../hooks/useSeeMore'
import useGridColumns from '../hooks/useGridColumns'
import usePersistedState from '../hooks/usePersistedState'
import useSessionState from '../hooks/useSessionState'
import SeeMore from '../components/common/SeeMore'
import SearchInput from '../components/common/SearchInput'
import { Cases } from '../routes/lazy'
import { telLink } from '../utils/jurisdiction'
// Sort choices for the clients list as [value, label] pairs
const SORT_OPTIONS = [
  ['name',   'Name A–Z'],
  ['cases',  'Most Cases'],
  ['newest', 'Newest First'],
  ['oldest', 'Oldest First'],
]

// Clients page: searchable, sortable grid of client cards
export default function Clients() {
  const { clients, cases, setShowAddClient, setSelectedClient, caseWindowRequest } = useApp()

  // A case opened from a client's details shows in a window over them; the Cases page itself is not shown
  const [caseOverlay, setCaseOverlay] = useState(false)
  useEffect(() => {
    if (caseWindowRequest != null) setCaseOverlay(true)
  }, [caseWindowRequest])

  // Client whose photo is open full size (null when closed)
  const [viewClient, setViewClient] = useState(null)

  // Search text and the selected sort order
  const [search, setSearch] = useSessionState('clients_search', '')
  const [sortBy, setSortBy] = usePersistedState('clients_sort', 'newest', SORT_OPTIONS.map(([v]) => v))

  // Number of cases linked to each client id, used for the 'Most Cases' sort
  const casesByClient = useMemo(() => {
    const map = {}
    cases.forEach(c => {
      caseClientIds(c).forEach(id => {
        map[id] = (map[id] || 0) + 1
      })
    })
    return map
  }, [cases])

  // Clients after applying the search text and sort order
  const displayedClients = useMemo(() => {
    let list = clients

    // Match the search text against name, email, phone numbers and address
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(cl =>
        (cl.name || '').toLowerCase().includes(q) ||
        (cl.email || '').toLowerCase().includes(q) ||
        (cl.whatsappPhone || cl.phone || '').toLowerCase().includes(q) ||
        (cl.additionalPhone || '').toLowerCase().includes(q) ||
        (cl.address || '').toLowerCase().includes(q)
      )
    }

    // Sort a copy so the original clients list is not changed
    return [...list].sort((a, b) => {
      if (sortBy === 'cases') {
        return (casesByClient[b.id] || 0) - (casesByClient[a.id] || 0)
      }
      if (sortBy === 'newest' || sortBy === 'oldest') {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : Number(a.id) || 0
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : Number(b.id) || 0
        return sortBy === 'newest' ? bTime - aTime : aTime - bTime
      }
      return (a.name || '').localeCompare(b.name || '')
    })
  }, [clients, search, sortBy, casesByClient])

  // Show the clients a page at a time; starts again when the search or sort changes
  const clientsStep = 18
  const [clientColumns, clientsGridRef] = useGridColumns()
  const {
    visible: visibleClients,
    remaining: clientsRemaining,
    showMore: showMoreClients,
  } = useSeeMore(displayedClients, `${search}|${sortBy}`, clientsStep, 0, { columns: clientColumns })

  return (
    <div className="clients-page">
      {caseOverlay && (
        <Suspense fallback={null}>
          <Cases windowOnly onWindowClose={() => setCaseOverlay(false)} />
        </Suspense>
      )}
      {/* Full-size view of a client's photo */}
      {viewClient && (
        <ImageViewer
          src={viewClient.profilePicture}
          alt={viewClient.name}
          caption={viewClient.name}
          onClose={() => setViewClient(null)}
        />
      )}
      {/* Page title and the Add Client button */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Clients</h1>
          <p className="page-subtitle">Your clients, their contact details and linked cases</p>
        </div>
        <button type="button" className="btn-gold" onClick={() => setShowAddClient(true)}>+ Add Client</button>
      </div>

      {/* Total number of clients */}
      <div className="status-tiles">
        <div className="status-tile">
          <span className="status-tile__label">Total Clients</span>
          <span className="status-tile__value">{clients.length}</span>
        </div>
      </div>

      {/* Search box and sort dropdown */}
      <div className="list-toolbar">
        <SearchInput placeholder="Search by name, email, phone, or address…" value={search} onChange={setSearch} />

        <div className="sort-control">
          <label htmlFor="clients-sort">Sort:</label>
          <Dropdown
            id="clients-sort"
            searchable={false}
            className="form-input"
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
          >
            {SORT_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Dropdown>
        </div>
      </div>

      {/* Grid with one card per client */}
      <div className="clients-grid" ref={clientsGridRef}>
        {visibleClients.map(cl => {
          // Linked cases and best available phone number for this card
          const clCases  = cases.filter(c => caseHasClient(c, cl.id))
          const phone    = cl.whatsappPhone || cl.additionalPhone || cl.phone || ''
          // Father's / husband's name and the newest case, so clients with the same name can be told apart
          const relation = relationText(cl)
          const recent   = latestCase(clCases)
          return (
            <div
              key={cl.id}
              className="card client-card u-pointer"
              onClick={() => setSelectedClient(cl)}
              
            >              <div className="client-card__header">
                {/* Avatar (photo or default person avatar) */}
                <div
                  className={`client-card__avatar${cl.profilePicture ? ' client-card__avatar--viewable' : ''}`}
                  {...(cl.profilePicture ? {
                    role: 'button',
                    tabIndex: 0,
                    title: 'View full size',
                    onClick: e => { e.stopPropagation(); setViewClient(cl) },
                    onKeyDown: e => {
                      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setViewClient(cl) }
                    },
                  } : {})}
                >
                  {cl.profilePicture ? <img src={cl.profilePicture} alt={cl.name} loading="lazy" decoding="async" /> : <Icon name="user" />}
                </div>
                <div>
                  {/* Client name and type badge */}
                  <p className="client-card__name">
                    <span role="button" tabIndex={0}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click() } }}>
                      {cl.name}
                    </span>
                  </p>
                  {relation && <p className="client-card__relation">{relation}</p>}
                  <span className={`badge badge--${cl.type === 'Corporate' ? 'corporate' : 'individual'}`}>
                    {cl.type}
                  </span>
                </div>
              </div>

              {/* Contact details, only shown if at least one exists */}
              {(cl.email || phone || cl.address) && (
                <div className="client-card__info">
                  {cl.email && <p className="client-card__info-row"><Icon name="mail" /> <a className="qa-link" href={`mailto:${cl.email}`} onClick={e => e.stopPropagation()}>{cl.email}</a></p>}
                  {phone && <p className="client-card__info-row"><Icon name="phone" /> <a className="qa-link" href={telLink(phone)} onClick={e => e.stopPropagation()}>{phone}</a></p>}
                  {cl.address && <p className="client-card__address"><Icon name="pin-map" /> {cl.address}</p>}
                </div>
              )}

              {/* Most recent case of this client */}
              {recent && (
                <div className="client-card__recent">
                  <p className="client-card__recent-title">{recent.title}</p>
                  {(recent.caseNo || recent.court) && (
                    <p className="client-card__recent-meta">{[recent.caseNo, recent.court].filter(Boolean).join(' · ')}</p>
                  )}
                </div>
              )}

              {/* Case nature badges (each nature once, first two) and total case count */}
              <div className="client-card__footer">
                {[...new Set(clCases.map(c => caseNatureOf(c)).filter(Boolean))].slice(0, 2).map(nature => (
                  <span key={nature} className="badge badge--case-type">{nature}</span>
                ))}
                <span className="client-card__case-count">
                  {clCases.length} case{clCases.length !== 1 ? 's' : ''}
                </span>
              </div>
            </div>
          )
        })}

        {/* See more when the list is long */}
        <SeeMore remaining={clientsRemaining} onClick={showMoreClients} />

        {/* Empty state when there are no clients or nothing matches the search */}
        {displayedClients.length === 0 && (
          <div className="empty-state empty-state--full">
            <div className="empty-state__icon"><Icon name="user" duotone /></div>
            <p className="empty-state__title">
              {clients.length === 0 ? 'No clients yet' : 'No clients match your search'}
            </p>
            <div className="u-actions-center">
              {clients.length === 0
                ? <button type="button" className="btn-gold" onClick={() => setShowAddClient(true)}>+ Add Client</button>
                : <button type="button" className="btn-outline btn-outline--sm" onClick={() => setSearch('')}>Clear search</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}