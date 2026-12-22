import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { MEDIATION_DISPOSED, MEDIATION_FAILED, MEDIATION_PENDING, MEDIATION_SETTLED } from '../../constants/data'
import { getErrorMessage } from '../../utils/errorMessages'
import { onLiveRefresh } from '../../utils/liveRefresh'
import usePersistedState from '../../hooks/usePersistedState'
import useSessionState from '../../hooks/useSessionState'
import AutoLoad from '../common/AutoLoad'
import Icon from '../common/Icon'
import SearchInput from '../common/SearchInput'
import AddMediationModal from './AddMediationModal'
import MediationCard from './MediationCard'
import MediationDetailModal from './MediationDetailModal'

const PAGE_SIZE = 20

const STATUS_FILTERS = [['', 'All'], [MEDIATION_PENDING, 'Pending'], [MEDIATION_DISPOSED, 'Disposed Off']]
const OUTCOME_FILTERS = [['', 'All'], [MEDIATION_SETTLED, 'Settled'], [MEDIATION_FAILED, 'Failed']]
const CHIP_CLASS = {
  [MEDIATION_PENDING]: 'mediation-chip--pending',
  [MEDIATION_DISPOSED]: 'mediation-chip--disposed',
  [MEDIATION_SETTLED]: 'mediation-chip--settled',
  [MEDIATION_FAILED]: 'mediation-chip--failed',
}

const disposedCount = counts => (counts.settled ?? 0) + (counts.failed ?? 0)

function statusCount(counts, value) {
  if (value === MEDIATION_DISPOSED) return disposedCount(counts)
  if (value === MEDIATION_PENDING) return counts.pending ?? 0
  return counts.all ?? 0
}

function outcomeCount(counts, value) {
  if (value === MEDIATION_SETTLED) return counts.settled ?? 0
  if (value === MEDIATION_FAILED) return counts.failed ?? 0
  return disposedCount(counts)
}

export default function MediationsView({ showAdd, setShowAdd }) {
  const { addToast } = useApp()

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [search, setSearch] = useSessionState('mediation_search', '')
  const [status, setStatus] = usePersistedState('mediation_status', '', STATUS_FILTERS.map(([v]) => v))
  const [outcome, setOutcome] = usePersistedState('mediation_outcome', '', OUTCOME_FILTERS.map(([v]) => v))
  const [counts, setCounts] = useState(null)
  const [opened, setOpened] = useState(null)
  const location = useLocation()
  const navigate = useNavigate()
  const wantedId = location.state?.mediationId

  useEffect(() => {
    if (!wantedId) return
    api.mediations.get(wantedId)
      .then(setOpened)
      .catch(e => addToast(getErrorMessage(e, 'Could not open the mediation'), 'error'))
    navigate(location.pathname, { replace: true, state: null })
  }, [wantedId])

  const chipsRef = useRef(null)
  const subChipsRef = useRef(null)
  const [elbowX, setElbowX] = useState(null)
  const [childX, setChildX] = useState(null)

  useLayoutEffect(() => {
    const row = chipsRef.current
    const measure = () => {
      const chip = row?.querySelector('[data-chip="disposed"]')
      if (!row || !chip) return
      const r = row.getBoundingClientRect()
      const c = chip.getBoundingClientRect()
      setElbowX(Math.round(c.left - r.left + c.width / 2))
      const first = subChipsRef.current?.querySelector('button')
      if (first) {
        const f = first.getBoundingClientRect()
        setChildX(Math.round(f.left - r.left + f.width / 2))
      }
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('orientationchange', measure)
    row?.addEventListener('scroll', measure)
    document.fonts?.ready?.then(measure)
    const observer = typeof ResizeObserver !== 'undefined' && row ? new ResizeObserver(measure) : null
    if (observer) observer.observe(row)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('orientationchange', measure)
      row?.removeEventListener('scroll', measure)
      observer?.disconnect()
    }
  }, [status])

  const filterParams = { status, outcome: status === MEDIATION_DISPOSED ? outcome : '' }

  const loadCounts = useCallback(() => {
    api.mediations.counts().then(res => { if (res) setCounts(res) }).catch(() => {})
  }, [])
  useEffect(() => { loadCounts() }, [loadCounts])

  const latest = useRef(0)

  const load = useCallback(async (pageNo, replace) => {
    const ticket = ++latest.current
    setLoading(true)
    try {
      const res = await api.mediations.list({ search: search.trim(), ...filterParams, page: pageNo, size: PAGE_SIZE })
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
        addToast(getErrorMessage(e, 'Could not load the mediations'), 'error')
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
      const params = { search: search.trim(), ...filterParams, size: PAGE_SIZE }
      const results = await Promise.all(Array.from({ length: loadedPages.current + 1 }, (_, n) => api.mediations.list({ ...params, page: n })))
      if (ticket !== latest.current) return
      const rows = results.flatMap(r => r?.content || []).filter((r, i, all) => all.findIndex(x => x.id === r.id) === i)
      setItems(rows)
      setOpened(prev => (prev ? rows.find(r => r.id === prev.id) || prev : prev))
    } catch {
      return
    }
  }, [search, status, outcome])
  useEffect(() => onLiveRefresh(() => { loadCounts(); if (!loading) refreshQuietly() }), [refreshQuietly, loading, loadCounts])

  useEffect(() => {
    const timer = setTimeout(() => load(0, true), search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [load, search])

  const replaceItem = useCallback(updated => {
    setItems(prev => prev.map(m => (m.id === updated.id ? updated : m)))
    setOpened(prev => (prev && prev.id === updated.id ? updated : prev))
    loadCounts()
  }, [loadCounts])

  function handleCreated(created) {
    setShowAdd(false)
    loadCounts()
    if (!search && (status === '' || status === MEDIATION_PENDING)) setItems(prev => [created, ...prev.filter(m => m.id !== created.id)])
    else load(0, true)
    setOpened(created)
  }

  function handleDeleted(id) {
    setItems(prev => prev.filter(m => m.id !== id))
    setOpened(null)
    loadCounts()
  }

  return (
    <>

      <div className="case-filters" ref={chipsRef}>
        {STATUS_FILTERS.map(([value, label]) => (
          <button aria-pressed={!!(status === value)}
            key={label}
            data-chip={value === MEDIATION_DISPOSED ? 'disposed' : undefined}
            type="button"
            className={`case-filter-btn${CHIP_CLASS[value] ? ` case-filter-btn--tinted ${CHIP_CLASS[value]}` : ''}${status === value ? ' case-filter-btn--active' : ''}`}
            onClick={() => { setStatus(value); if (value !== MEDIATION_DISPOSED) setOutcome('') }}
          >
            {CHIP_CLASS[value] && <span className="case-filter-btn__dot" aria-hidden="true" />}
            {label}
            {counts && <span className="case-filter-btn__count">{statusCount(counts, value)}</span>}
          </button>
        ))}
      </div>

      {status === MEDIATION_DISPOSED && (
        <div
          className="case-filters misc-subfilters"
          role="group"
          aria-label="Disposed off mediations"
          ref={subChipsRef}
          style={elbowX != null ? { '--elbow-x': `${elbowX}px`, '--child-x': `${childX ?? 0}px` } : undefined}
        >
          {OUTCOME_FILTERS.map(([value, label]) => (
            <button aria-pressed={!!(outcome === value)}
              key={label}
              type="button"
              className={`case-filter-btn${CHIP_CLASS[value] ? ` case-filter-btn--tinted ${CHIP_CLASS[value]}` : ''}${outcome === value ? ' case-filter-btn--active' : ''}`}
              onClick={() => setOutcome(value)}
            >
              {CHIP_CLASS[value] && <span className="case-filter-btn__dot" aria-hidden="true" />}
              {label}
              {counts && <span className="case-filter-btn__count">{outcomeCount(counts, value)}</span>}
            </button>
          ))}
        </div>
      )}

      <div className="list-toolbar">
        <SearchInput placeholder="Search by title, case, case number, client or mediator…" value={search} onChange={setSearch} />
      </div>

      {items.length === 0 && !loading && (
        <div className="misc-empty">
          <Icon name="folders" />
          <p>{search || status ? 'No mediations match your search.' : 'No mediations yet.'}</p>
          {!search && !status && <button type="button" className="btn-gold" onClick={() => setShowAdd(true)}>+ Add your first mediation</button>}
        </div>
      )}

      <div className="case-list">
        {items.map(m => <MediationCard key={m.id} mediation={m} onOpen={setOpened} />)}
      </div>

      {loading && <p className="doc-group__meta misc-loading">Loading…</p>}

      <AutoLoad onLoad={() => load(page + 1, false)} active={hasMore && !loading} depKey={page} />

      {showAdd && <AddMediationModal onClose={() => setShowAdd(false)} onCreated={handleCreated} />}

      {opened && (
        <MediationDetailModal
          mediation={opened}
          onChange={replaceItem}
          onDeleted={handleDeleted}
          onClose={() => setOpened(null)}
        />
      )}
    </>
  )
}
