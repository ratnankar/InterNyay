import AutoLoad from '../components/common/AutoLoad'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import { onLiveRefresh } from '../utils/liveRefresh'
import { MISC_ALLOWED, MISC_APP_NAME, MISC_DISALLOWED, MISC_DISPOSED, MISC_PENDING, MISC_WITHDRAWN } from '../constants/data'
import useChipBrace from '../hooks/useChipBrace'
import ChipBrace from '../components/common/ChipBrace'
import { getErrorMessage } from '../utils/errorMessages'
import { statusText } from '../components/misc/miscUtils'
import CardStrip from '../components/common/CardStrip'
import MiscSummaryFields from '../components/misc/MiscSummaryFields'
import AddMiscApplicationModal from '../components/modals/AddMiscApplicationModal'
import MiscApplicationDetailModal from '../components/modals/MiscApplicationDetailModal'
import FitLabel from '../components/common/FitLabel'
import Icon from '../components/common/Icon'
import NextHearingBox from '../components/common/NextHearingBox'
import useClockTick from '../hooks/useClockTick'
import { formatDisplayDate, hearingBoxPhase } from '../utils/dateUtils'
import MiscNextHearingModal from '../components/misc/MiscNextHearingModal'
import SearchInput from '../components/common/SearchInput'
import usePersistedState from '../hooks/usePersistedState'
import MiscViewTabs, { MISC_VIEWS } from '../components/misc/MiscViewTabs'
import MediationsView from '../components/mediation/MediationsView'
import useSessionState from '../hooks/useSessionState'
import { CaseCards } from '../components/common/Skeletons'

const FILTERS = [['', 'All'], [MISC_PENDING, 'Pending'], [MISC_DISPOSED, 'Disposed Off']]
const OUTCOME_FILTERS = [['', 'All'], [MISC_ALLOWED, 'Allowed'], [MISC_DISALLOWED, 'Disallowed'], [MISC_WITHDRAWN, 'Withdrawn']]
const STATUS_COUNT_KEY = { '': 'all', [MISC_PENDING]: 'pending', [MISC_DISPOSED]: 'disposed' }
const CHIP_COLORS = { [MISC_PENDING]: '#0B7A75', [MISC_DISPOSED]: '#C62828', [MISC_ALLOWED]: '#E67E22', [MISC_DISALLOWED]: '#6b7385', [MISC_WITHDRAWN]: '#7E57C2' }
const OUTCOME_COUNT_KEY = { '': 'disposed', [MISC_ALLOWED]: 'allowed', [MISC_DISALLOWED]: 'disallowed', [MISC_WITHDRAWN]: 'withdrawn' }
const PAGE_SIZE = 20
const ACCENTS = { Pending: '#0B7A75', Disposed: '#C62828', [MISC_ALLOWED]: '#E67E22', [MISC_DISALLOWED]: '#6b7385', [MISC_WITHDRAWN]: '#7E57C2' }

function ApplicationsView({ showAdd, setShowAdd }) {
  const { addToast } = useApp()
  const location = useLocation()
  const navigate = useNavigate()

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [search, setSearch] = useSessionState('misc_search', '')
  const [status, setStatus] = usePersistedState('misc_status', '', FILTERS.map(([v]) => v))
  const [outcome, setOutcome] = usePersistedState('misc_outcome', '', OUTCOME_FILTERS.map(([v]) => v))
  const [counts, setCounts] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [updateApp, setUpdateApp] = useState(null)

  const { chipsRef, braceRef, subChipsRef, bracePath } = useChipBrace()

  const loadCounts = useCallback(() => {
    api.miscApplications.counts().then(res => { if (res) setCounts(res) }).catch(() => {})
  }, [])
  useEffect(() => { loadCounts() }, [loadCounts])

  const latest = useRef(0)

  const load = useCallback(async (pageNo, replace) => {
    const ticket = ++latest.current
    setLoading(true)
    try {
      const res = await api.miscApplications.list({ search: search.trim(), status, outcome: status === MISC_DISPOSED ? outcome : '', page: pageNo, size: PAGE_SIZE })
      if (ticket !== latest.current) return
      const rows = res?.content || []
      setItems(prev => (replace ? rows : [...prev, ...rows.filter(r => !prev.some(p => p.id === r.id))]))
      const info = res?.page
      const isLast = typeof res?.last === 'boolean'
        ? res.last
        : info && Number.isFinite(info.totalPages)
          ? info.number + 1 >= info.totalPages
          : rows.length < PAGE_SIZE
      setHasMore(!isLast && rows.length > 0)
      setPage(pageNo)
    } catch (e) {
      if (ticket === latest.current) {
        addToast(getErrorMessage(e, 'Could not load the applications'), 'error')
        if (!replace) setHasMore(false)
      }
    } finally {
      if (ticket === latest.current) setLoading(false)
    }
  }, [search, status, outcome, addToast])

  const loadedPages = useRef(0)
  loadedPages.current = page
  const refreshQuietly = useCallback(async () => {
    const ticket = latest.current
    try {
      const params = { search: search.trim(), status, outcome: status === MISC_DISPOSED ? outcome : '', size: PAGE_SIZE }
      const results = await Promise.all(Array.from({ length: loadedPages.current + 1 }, (_, n) => api.miscApplications.list({ ...params, page: n })))
      if (ticket !== latest.current) return
      const rows = results.flatMap(r => r?.content || [])
      setItems(rows.filter((r, i) => rows.findIndex(x => x.id === r.id) === i))
    } catch {}
  }, [search, status, outcome])
  useEffect(() => onLiveRefresh(() => { loadCounts(); if (!loading) refreshQuietly() }), [refreshQuietly, loading, loadCounts])

  useEffect(() => {
    const timer = setTimeout(() => load(0, true), search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [load, search])

  const replaceItem = useCallback(updated => {
    setItems(prev => prev.map(a => (a.id === updated.id ? updated : a)))
    setExtra(prev => (prev && prev.id === updated.id ? updated : prev))
    loadCounts()
  }, [loadCounts])

  const [extra, setExtra] = useState(null)
  const wantedId = location.state?.openId
  useEffect(() => {
    if (!wantedId) return
    setOpenId(wantedId)
    api.miscApplications.get(wantedId).then(setExtra).catch(() => {})
    navigate(location.pathname, { replace: true, state: null })
  }, [wantedId])

  const opened = items.find(a => a.id === openId) || (extra && extra.id === openId ? extra : null)

  return (
    <>

      <div className="case-filters" ref={chipsRef}>
        {FILTERS.map(([value, label]) => (
          <button aria-pressed={!!(status === value)}
            key={label}
            data-chip={value === MISC_DISPOSED ? 'disposed' : undefined}
            type="button"
            className={`case-filter-btn${CHIP_COLORS[value] ? ' case-filter-btn--tinted' : ''}${status === value ? ' case-filter-btn--active' : ''}`}
            style={CHIP_COLORS[value] ? { '--chip-accent': CHIP_COLORS[value] } : undefined}
            onClick={() => { setStatus(value); if (value !== MISC_DISPOSED) setOutcome('') }}
          >
            {CHIP_COLORS[value] && <span className="case-filter-btn__dot" aria-hidden="true" />}
            {label}
            {counts && <span className="case-filter-btn__count">{counts[STATUS_COUNT_KEY[value]] ?? 0}</span>}
          </button>
        ))}
      </div>

      {status === MISC_DISPOSED && (
        <>
        <ChipBrace ref={braceRef} path={bracePath} />
        <div className="case-filters misc-subfilters" role="group" aria-label="Disposed off applications" ref={subChipsRef}>
          {OUTCOME_FILTERS.map(([value, label]) => (
            <button aria-pressed={!!(outcome === value)}
              key={label}
              type="button"
              className={`case-filter-btn${CHIP_COLORS[value] ? ' case-filter-btn--tinted' : ''}${outcome === value ? ' case-filter-btn--active' : ''}`}
              style={CHIP_COLORS[value] ? { '--chip-accent': CHIP_COLORS[value] } : undefined}
              onClick={() => setOutcome(value)}
            >
              {CHIP_COLORS[value] && <span className="case-filter-btn__dot" aria-hidden="true" />}
              {label}
              {counts && <span className="case-filter-btn__count">{counts[OUTCOME_COUNT_KEY[value]] ?? 0}</span>}
            </button>
          ))}
        </div>
        </>
      )}

      <div className="list-toolbar">
        <SearchInput aria-label="Search applications" placeholder="Search by application, case, case or file number, or client…" value={search} onChange={setSearch} />
      </div>

      {items.length === 0 && !loading && (
        <div className="misc-empty">
          <Icon name="folders" />
          <p>{search || status ? 'No applications match your search.' : 'No applications yet.'}</p>
          {!search && !status && <button type="button" className="btn-gold" onClick={() => setShowAdd(true)}>+ Add your first application</button>}
          {(search || status) && <button type="button" className="btn-outline" onClick={() => { setSearch(''); setStatus(''); setOutcome('') }}>Clear search and filters</button>}
        </div>
      )}

      <div className="case-list">
        {loading && items.length === 0 && <CaseCards n={6} view="" facts={7} />}
        {items.map(a => {
          const disposed = a.status === MISC_DISPOSED
          return (
            <div key={a.id} className="card case-card" role="button" tabIndex={0}
              style={{ '--case-accent': ACCENTS[disposed ? (a.disposalOutcome || 'Disposed') : 'Pending'] }}
              onClick={() => setOpenId(a.id)}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenId(a.id) } }}>
              <div className="case-card__header">
                <div className="case-card__left">
                  <div className="case-card__meta-row">
                    <span className="case-card__status">
                      <span className="case-card__status-dot" aria-hidden="true" />
                      {statusText(a)}
                    </span>
                  </div>

                  <h3 className="case-card__title"><span>{a.applicationType}</span></h3>

                  <MiscSummaryFields app={a} />
                </div>

                {disposed || !a.hearingDate ? (
                  <CardStrip label={disposed ? 'Disposed Off' : 'Next Hearing'} value={disposed ? (a.disposedOn ? formatDisplayDate(a.disposedOn) : 'Date not recorded') : 'Not scheduled'} />
                ) : a.portalSynced ? (
                  <NextHearingBox
                    date={a.hearingDate}
                    refreshTitle="Update the next hearing date"
                    onRefresh={() => setUpdateApp(a)}
                  />
                ) : (
                  <UpcomingHearingBox date={a.hearingDate} />
                )}
              </div>
            </div>
          )
        })}
      </div>

      {loading && items.length > 0 && <p className="doc-group__meta misc-loading">Loading…</p>}

      <AutoLoad onLoad={() => load(page + 1, false)} active={hasMore && !loading} depKey={page} />

      {showAdd && (
        <AddMiscApplicationModal
          onClose={() => setShowAdd(false)}
          onCreated={app => {
            setShowAdd(false)
            loadCounts()
            if (!search && !status) setItems(prev => [app, ...prev.filter(a => a.id !== app.id)])
            else load(0, true)
            setOpenId(app.id)
          }}
        />
      )}

      {updateApp && (
        <MiscNextHearingModal app={updateApp} onChange={replaceItem} onClose={() => setUpdateApp(null)} />
      )}

      {opened && (
        <MiscApplicationDetailModal
          app={opened}
          onChange={replaceItem}
          onDeleted={id => { setItems(prev => prev.filter(a => a.id !== id)); setExtra(null); setOpenId(null); loadCounts() }}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  )
}

export default function MiscApplications() {
  const location = useLocation()
  const [view, setView] = usePersistedState('misc_view', 'applications', MISC_VIEWS)
  const [showAdd, setShowAdd] = useState(false)
  const openRequested = !!location.state?.openId
  const mediationRequested = location.state?.mediationId

  useEffect(() => {
    if (openRequested) setView('applications')
  }, [openRequested, setView])

  useEffect(() => {
    if (mediationRequested) setView('mediations')
  }, [mediationRequested, setView])

  const current = openRequested ? 'applications' : mediationRequested ? 'mediations' : view
  const mediations = current === 'mediations'

  function changeView(next) {
    setShowAdd(false)
    setView(next)
  }

  return (
    <div className="misc-page">
      <div className="page-header">
        <div>
          <h1 className="page-title"><FitLabel full={MISC_APP_NAME.full} short={MISC_APP_NAME.short} /></h1>
          <p className="page-subtitle">
            {mediations
              ? 'Mediations with their hearing dates, mediators, outcomes and documents'
              : 'Applications filed in your cases, with their hearing dates, orders and documents'}
          </p>
        </div>
        <button type="button" className="btn-gold" onClick={() => setShowAdd(true)}>
          {mediations ? '+ Add Mediation' : '+ Add Application'}
        </button>
      </div>

      <MiscViewTabs view={current} onChange={changeView} />

      {mediations
        ? <MediationsView showAdd={showAdd} setShowAdd={setShowAdd} />
        : <ApplicationsView showAdd={showAdd} setShowAdd={setShowAdd} />}
    </div>
  )
}

function UpcomingHearingBox({ date }) {
  const now = useClockTick()
  if (hearingBoxPhase(date, now) === 'expired') return <CardStrip label="Last Hearing" value={formatDisplayDate(date)} />
  return <NextHearingBox date={date} />
}
