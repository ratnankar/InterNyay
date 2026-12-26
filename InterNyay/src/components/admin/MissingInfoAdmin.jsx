import { useEffect, useState } from 'react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import { useCourts, courtDistrictLabel, buildingWithFloor } from '../../constants/courts'
import { getErrorMessage } from '../../utils/errorMessages'
import useSessionState from '../../hooks/useSessionState'
import Dropdown from '../common/Dropdown'
import SearchInput from '../common/SearchInput'
import { sortByPlace } from './PlaceGroupedGrid'
import { LISTING_DETAILS, roomsWithoutJudge, listingsWithGaps, judgesWithGaps } from './missingInfo'

const place = x => [x.courtRoomNo ? `Court No. ${x.courtRoomNo}` : 'No court no.', buildingWithFloor(x.building, x.floor)].filter(Boolean).join(' · ')

// Saves rows as a CSV file Excel opens. A leading = + - @ is quoted so a cell is never run as a formula
function downloadCsv(name, table) {
  const cell = v => `"${String(v ?? '').replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`
  const url = URL.createObjectURL(new Blob(['\ufeff' + table.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// The stages of a place, top down. Each dropdown lists every option under the stages picked above it
const STAGES = [['court', 'court', 'All courts'], ['district', 'district', 'All districts'], ['building', 'building', 'All buildings'], ['courtRoomNo', 'courtNo', 'All court nos.']]
const collator = new Intl.Collator(undefined, { numeric: true })
// Whether a place is under the picked options, looking at the first "depth" stages only
const under = (x, picked, depth = STAGES.length) => STAGES.slice(0, depth).every(([key], i) => !picked[i] || (x[key] || '') === picked[i])
// A judge's places are the seats held
const inPlace = (x, picked, depth) => (x.seats ? (!picked.slice(0, depth).some(Boolean) || x.seats.some(s => under(s, picked, depth))) : under(x, picked, depth))

const ROOM_STATUS = ['No listing', 'Listed as vacant', 'No court no. added']
const roomStatus = x => ROOM_STATUS[x.empty ? 2 : x.listingId ? 1 : 0]
// The options of each tab
const CHIPS = { rooms: ROOM_STATUS, details: LISTING_DETAILS.map(([, label]) => label), judges: ['Photo', 'Court listing'] }

const VIEWS = [['rooms', 'Courts with no judge'], ['details', 'Missing details'], ['judges', 'Judges: photo or court']]

// Judges List > Missing info. onOpenListing(id) edits a listing, onAddListing(place) starts a new one there,
// onOpenJudges() goes to the Judges section
export default function MissingInfoAdmin({ onOpenListing, onAddListing, onOpenJudges }) {
  const { rows, loaded } = useCourts()
  const { addToast } = useApp()
  const [data, setData] = useState(null)
  const [view, setView] = useSessionState('admin_missing_view', 'rooms')
  const [court, setCourt] = useSessionState('admin_missing_court', '')
  const [district, setDistrict] = useSessionState('admin_missing_district', '')
  const [building, setBuilding] = useSessionState('admin_missing_building', '')
  const [courtNo, setCourtNo] = useSessionState('admin_missing_court_no', '')
  const [chosen, setChosen] = useSessionState('admin_missing_options', {})
  const [search, setSearch] = useSessionState('admin_missing_search', '')
  // Headings the admin opened, kept so they are still open after fixing a listing
  const [opened, setOpened] = useSessionState('admin_missing_opened', [])

  useEffect(() => {
    Promise.all([api.judgesList.list({ includeHistory: false }), api.judgeProfiles.list()])
      .then(([listings, profiles]) => setData({ listings: listings || [], profiles: profiles || [] }))
      .catch(e => addToast(getErrorMessage(e, 'Could not load the Judges List'), 'error'))
  }, [addToast])

  if (!data || !loaded) return <p className="admin__empty">Loading…</p>

  const q = search.trim().toLowerCase()
  const has = (...values) => !q || values.some(v => String(v || '').toLowerCase().includes(q))
  const picked = [court, district, building, courtNo]
  const setters = [setCourt, setDistrict, setBuilding, setCourtNo]
  // Picking a stage clears the ones below it
  const pick = (i, value) => setters.slice(i).forEach((set, n) => set(n ? '' : value))

  // Everything that is missing, before the place filters
  const allRooms = roomsWithoutJudge(rows, data.listings).filter(x => has(x.court, x.district, x.building, x.courtRoomNo))
  const everyGap = listingsWithGaps(data.listings).filter(x => has(x.name, x.court, x.district, x.building, x.courtRoomNo))
  const allJudges = judgesWithGaps(data.profiles).filter(p => has(p.name, ...(p.courts || [])))

  // The option picked on this tab ('' = all)
  const field = chosen[view] || ''
  const setField = value => setChosen(all => ({ ...all, [view]: value }))
  const lists = { rooms: allRooms.map(x => ({ ...x, missing: [roomStatus(x)] })), details: everyGap, judges: allJudges }
  const withField = list => list.filter(x => !field || x.missing.includes(field))
  // This tab's items under the picked place, and the ones shown after the picked option
  const inView = lists[view].filter(x => inPlace(x, picked))
  const shown = withField(inView)
  const rooms = view === 'rooms' ? shown : []
  const gaps = view === 'details' ? shown : []
  const judges = view === 'judges' ? shown : []

  const totals = Object.fromEntries(Object.entries(lists).map(([id, list]) => [id, list.filter(x => inPlace(x, picked)).length]))

  // All options of a stage from the court table, each with how many items of this view are under it
  const current = withField(lists[view])
  const optionsOf = i => {
    const [, column] = STAGES[i]
    const table = rows.filter(r => under({ ...r, courtRoomNo: r.courtNo }, picked, i))
    return [...new Set(table.map(r => r[column]).filter(Boolean))].sort(collator.compare).map(value => {
      const at = [...picked.slice(0, i), value]
      return { value, n: current.filter(x => inPlace(x, at, i + 1)).length }
    })
  }

  function exportView() {
    const where = x => [x.court, x.district, x.building, x.floor, x.courtRoomNo]
    const columns = ['Court', 'District', 'Building', 'Floor', 'Court no.']
    const table = view === 'rooms'
      ? [[...columns, 'Status'], ...sortByPlace(rooms).map(x => [...where(x), x.missing[0]])]
      : view === 'details'
        ? [[...columns, 'Judge', 'Missing'], ...sortByPlace(gaps).map(x => [...where(x), x.name, x.missing.join('; ')])]
        : [['Judge', 'Courts', 'Missing'], ...judges.map(p => [p.name, (p.courts || []).join('; '), p.missing.join('; ')])]
    downloadCsv(`missing-${view}.csv`, table)
  }

  // Court / district headings with their rows
  const groups = new Map()
  if (view !== 'judges') {
    sortByPlace(view === 'rooms' ? rooms : gaps).forEach(x => {
      const title = courtDistrictLabel(x.court, x.district) || 'No court'
      if (!groups.has(title)) groups.set(title, [])
      groups.get(title).push(x)
    })
  }

  const item = (key, title, note, button, onClick) => (
    <li key={key} style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between', padding: '0.625rem 0', borderTop: '1px solid rgba(128,128,128,0.25)' }}>
      <span style={{ minWidth: 0 }}><strong>{title}</strong><br /><span className="admin__hint">{note}</span></span>
      <button type="button" className="btn-outline btn-outline--sm" onClick={onClick}>{button}</button>
    </li>
  )
  const listStyle = { listStyle: 'none', margin: 0, padding: 0 }
  const count = view === 'rooms' ? rooms.length : view === 'details' ? gaps.length : judges.length

  return (
    <>
      <div className="change-judge__tabs change-judge__tabs--sub">
        {VIEWS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} className={view === id ? 'btn-gold' : 'btn-outline'} onClick={() => setView(id)}>
            {label} ({totals[id]})
          </button>
        ))}
      </div>

      <div className="admin__toolbar">
        <SearchInput placeholder="Search…" value={search} onChange={setSearch} />
        {STAGES.map(([key, , all], i) => (
          <Dropdown key={key} aria-label={all} className="form-input" wrapperClassName="u-maxw-200" value={picked[i]} onChange={e => pick(i, e.target.value)}>
            <option value="">{all}</option>
            {optionsOf(i).map(o => <option key={o.value} value={o.value}>{`${o.value} (${o.n})`}</option>)}
          </Dropdown>
        ))}
        <button type="button" className="btn-outline" onClick={exportView} disabled={!count}>Download CSV</button>
        <span className="admin__count">{count} found</span>
      </div>

      <div className="qa-chips" style={{ marginBottom: '0.75rem' }}>
        {['', ...CHIPS[view]].map(label => (
          <button key={label || 'all'} type="button" aria-pressed={field === label} className="qa-chip qa-chip--toggle"
            style={field === label ? { borderColor: 'var(--color-gold)', fontWeight: 700 } : undefined}
            onClick={() => setField(label)}>
            {label || 'All'} · {label ? inView.filter(x => x.missing.includes(label)).length : inView.length}
          </button>
        ))}
      </div>

      {count === 0 && <p className="admin__empty">Nothing is missing here</p>}

      {[...groups].map(([title, list]) => (
        <details key={`${view}|${title}`} open={!!q || !!court || opened.includes(title)}
          onToggle={e => {
            const isOpen = e.currentTarget.open
            if (!q && !court) setOpened(list => (isOpen === list.includes(title) ? list : isOpen ? [...list, title] : list.filter(t => t !== title)))
          }}>
          <summary style={{ cursor: 'pointer', padding: '0.75rem 0', fontWeight: 600 }}>{title} ({list.length})</summary>
          <ul style={listStyle}>
            {list.map((x, i) => view === 'rooms'
              ? item(i, x.empty ? 'No court no. added' : place(x), x.listingId ? 'Listed as vacant' : 'No listing',
                x.listingId ? 'Open listing' : 'Add judge', () => (x.listingId ? onOpenListing(x.listingId) : onAddListing(x)))
              : item(x.id, `${x.name} · ${place(x)}`, `Missing: ${x.missing.join(', ')}`, 'Fill', () => onOpenListing(x.id)))}
          </ul>
        </details>
      ))}

      {view === 'judges' && (
        <ul style={listStyle}>
          {judges.map(p => item(p.id, p.name, `Missing: ${p.missing.join(', ')}`, 'Open Judges', () => onOpenJudges(p.name)))}
        </ul>
      )}
    </>
  )
}
