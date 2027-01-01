import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { STATUS_COLORS, DISPOSAL_GROUPS, DISPOSAL_GROUP_COLORS, isClosedCase } from '../constants/data'
import { caseWarnings } from '../utils/caseWarnings'
import { statusChangeQuestion, disposalOutcomeOf, disposalGroupOf } from '../utils/caseStatus'
import useChipBrace from '../hooks/useChipBrace'
import ChipBrace from '../components/common/ChipBrace'
import { useCourts, caseCourtLabel } from '../constants/courts'
import { caseClientNames } from '../utils/caseClients'
import { formatDay, formatDisplayDate, formatShortDate } from '../utils/dateUtils'
import { caseNatureOf } from '../utils/caseClassification'
import { CASE_NATURES, reliefOptions } from '../constants/caseCatalog'
import useSeeMore from '../hooks/useSeeMore'
import usePersistedState from '../hooks/usePersistedState'
import SeeMore from '../components/common/SeeMore'
import CaseHearings from '../components/common/CaseHearings'
import CaseFields from '../components/common/CaseFields'
import CaseParties from '../components/common/CaseParties'
import CardStrip from '../components/common/CardStrip'
import CaseSummaryFields from '../components/common/CaseSummaryFields'
import CaseBriefFields from '../components/common/CaseBriefFields'
import useGridColumns from '../hooks/useGridColumns'
import { documentTitle, documentTypeLabel, isOrderDocument, isEvidenceDocument, isMiscDocument, evidenceTitle } from '../utils/documentUtils'
import MiscDocsSection from '../components/misc/MiscDocsSection'
import CaseStatusSelect from '../components/common/CaseStatusSelect'
import Dropdown from '../components/common/Dropdown'

import Icon from '../components/common/Icon'
import ShareButton from '../components/common/ShareButton'
import { caseShareFields } from '../utils/shareText'
import NextHearingBox from '../components/common/NextHearingBox'
import NoFileNumberModal, { lacksFileNumber } from '../components/modals/NoFileNumberModal'
import ModalPortal from '../components/common/ModalPortal'
import useOverlayClose from '../hooks/useOverlayClose'
import api from '../services/api'
import { getErrorMessage } from '../utils/errorMessages'
import CnrScannerModal from '../components/modals/CnrScannerModal'
import ImportCasesModal from '../components/modals/ImportCasesModal'
import { fetchImported, forgetImported, loadImported, saveImported, uploadImported } from '../utils/myCasesImport'
import DocInfoButton from '../components/common/DocInfoButton'
import ToggleSwitch from '../components/common/ToggleSwitch'
import { confirmDialog } from '../utils/confirmDialog'
import useSessionState from '../hooks/useSessionState'
import ClearableDateInput from '../components/common/ClearableDateInput'
import SearchInput from '../components/common/SearchInput'
import Chevron from '../components/common/Chevron'
import { pad2 } from '../utils/text'
import { CaseCards } from '../components/common/Skeletons'
import renderCourtOptions from '../components/common/courtOptions'
const STATUSES = ['All', 'Pending', 'On Hold', 'Decided', 'Withdrawn']

const statusKeyFor = userId => `internyay_case_status_${userId}`
const restoredFor = new Set()

const CASE_FILTER_FIELDS = [
  ['court', 'Court'],
  ['nature', 'Case Nature'],
  ['relief', 'Relief Sought'],
  ['caseType', 'Case Type'],
  ['dateInterval', 'Date Interval'],
]

const SORT_OPTIONS = [
  ['courtNo', 'Case No.'],
  ['fileNo', 'File No.'],
  ['hearing', 'Next Hearing'],
  ['updated', 'Recently Updated'],
  ['newest', 'Newest First'],
  ['oldest', 'Oldest First'],
]

const VIEW_OPTIONS = [
  ['cards', 'Cards', 'grid'],
  ['compact', 'Compact', 'grid-small'],
  ['list', 'List', 'list'],
]

const DATE_PRESETS = [
  ['today', 'Today'],
  ['week', 'This Week'],
  ['next7', 'Next 7 Days'],
]

const toIsoLocal = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`

function presetRange(key) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  if (key === 'week') {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
    end.setTime(start.getTime())
    end.setDate(start.getDate() + 6)
  } else if (key === 'next7') {
    end.setDate(start.getDate() + 6)
  }
  return [toIsoLocal(start), toIsoLocal(end)]
}

function filedKey(c) {
  return c.filingDate || String(c.createdAt || '').slice(0, 10) || ''
}

function compareFiled(a, b, dir) {
  const x = filedKey(a)
  const y = filedKey(b)
  if (!x && !y) return 0
  if (!x) return 1
  if (!y) return -1
  const diff = dir === 'newest' ? y.localeCompare(x) : x.localeCompare(y)
  return diff || (dir === 'newest'
    ? String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    : String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
}

function compareUpdated(a, b) {
  const x = String(a.updatedAt || '')
  const y = String(b.updatedAt || '')
  if (!x && !y) return 0
  if (!x) return 1
  if (!y) return -1
  return y.localeCompare(x)
}

function compareFileNo(a, b) {
  const x = String(a.fileNo || '').trim()
  const y = String(b.fileNo || '').trim()
  if (!x && !y) return 0
  if (!x) return 1
  if (!y) return -1
  return x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' })
}

function compareCourtNo(a, b) {
  const x = String(a.courtNo || '').trim()
  const y = String(b.courtNo || '').trim()
  if (!x && !y) return 0
  if (!x) return 1
  if (!y) return -1
  return x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' })
}

function compareHearing(a, b) {
  if (!a.nextHearing && !b.nextHearing) return 0
  if (!a.nextHearing) return 1
  if (!b.nextHearing) return -1
  return String(a.nextHearing).localeCompare(String(b.nextHearing))
}

const FIRST_CARDS = 6

export default function Cases({ windowOnly = false, onWindowClose }) {
  const courtTable = useCourts()
  const {
    clients,
    cases,
    filteredCases,
    filterStatus,
    setFilterStatus,
    selectedCase,
    setSelectedCase,
    showAddCase,
    openAddCase,
    setUploadDocCaseId,
    openEditCase,
    setTransactionCaseId,
    isAssociate,
    handleDeleteCase,
    handleUpdateCase,
    handleDeleteDocument,
    handleViewDocument,
    whatsappBusy,
    toggleCaseReminders,
    caseRemindersOn,
    caseHasReminderNumber,
    setCaseReminderDays,
    sendHearingReminder,
    setShowUploadEvidence,
    setEvidenceCategory,
    setEvidenceTargetId,
    hearingCountsByCase,
    currentUser,
    addToast,
    syncCaseNextHearing, syncCaseDisposal,
    bumpHearings,
    todos,
    updateTodo,
    caseWindowRequest,
    setCaseWindowRequest,
    setCases,
    dataLoaded,
  } = useApp()
  const [scannerOpen, setScannerOpen] = useState(false)
  const [noFileOpen, setNoFileOpen] = useState(false)
  const [windowCaseId, setWindowCaseId] = useState(null)
  const windowCase = windowCaseId != null ? cases.find(x => x.id === windowCaseId) : null
  const caseWindowHandlers = useOverlayClose(() => setWindowCaseId(null))
  const windowWasOpen = useRef(false)
  useEffect(() => {
    if (!windowOnly) return
    if (windowCase) windowWasOpen.current = true
    else if (windowWasOpen.current) { windowWasOpen.current = false; onWindowClose?.() }
  }, [windowOnly, windowCase])
  const noFileCount = useMemo(() => cases.filter(lacksFileNumber).length, [cases])

  async function refreshCardHearing(c) {
    try {
      const res = await api.cases.refreshHearing(c.id)
      const dateChanged = res && res.nextHearing !== undefined && (res.nextHearing || null) !== (c.nextHearing || null)
      const statusChanged = res && res.status && res.status !== c.status
      if (dateChanged || statusChanged) {
        syncCaseNextHearing(c.id, res.nextHearing, statusChanged ? { status: res.status, decisionDate: res.decisionDate || null } : {})
      }
      syncCaseDisposal(c.id, res)
      bumpHearings(c.id)
      addToast(res?.message || 'Refreshed from eCourts')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not refresh from eCourts'), 'error')
    }
  }

  const [importItems, setImportItems] = useState(() => loadImported(currentUser?.id != null ? String(currentUser.id) : undefined))
  const importOwnerId = currentUser?.id != null ? String(currentUser.id) : ''
  const importOwnerRef = useRef(importOwnerId)

  useEffect(() => {
    if (importOwnerRef.current === importOwnerId) return
    importOwnerRef.current = importOwnerId
    setImportItems(loadImported(importOwnerId))
    setImportOpen(false)
  }, [importOwnerId])

  useEffect(() => {
    if (!importOwnerId) return undefined
    let alive = true
    fetchImported().then(list => {
      if (!alive) return
      if (list) {
        setImportItems(list)
        saveImported(list, importOwnerId)
      } else {
        const local = loadImported(importOwnerId)
        if (local) uploadImported(local)
      }
    })
    return () => { alive = false }
  }, [importOwnerId])
  const [importOpen, setImportOpen] = useState(false)
  const backToImport = useRef(false)

  useEffect(() => {
    if (showAddCase || !backToImport.current) return
    backToImport.current = false
    setImportOpen(true)
  }, [showAddCase])

  const statusUserId = currentUser?.id
  useLayoutEffect(() => {
    if (!statusUserId || restoredFor.has(statusUserId)) return
    restoredFor.add(statusUserId)
    try {
      const saved = localStorage.getItem(statusKeyFor(statusUserId))
      if (saved && STATUSES.includes(saved)) setFilterStatus(saved)
    } catch {}
  }, [statusUserId, setFilterStatus])

  const chooseStatus = status => {
    setFilterStatus(status)
    if (!statusUserId) return
    try { localStorage.setItem(statusKeyFor(statusUserId), status) } catch {}
  }

  const statusCounts = useMemo(() => {
    const counts = { All: cases.length }
    STATUSES.slice(1).forEach(st => { counts[st] = 0 })
    cases.forEach(c => {
      const st = c.status || 'Pending'
      if (counts[st] !== undefined) counts[st] += 1
    })
    return counts
  }, [cases])

  const [chosenOutcome, setOutcome] = usePersistedState('cases_outcome', '', ['', ...DISPOSAL_GROUPS])
  const { chipsRef, braceRef, subChipsRef, bracePath } = useChipBrace()
  const outcomeCounts = useMemo(() => {
    const counts = {}
    cases.forEach(c => {
      const o = disposalGroupOf(c)
      if (o) counts[o] = (counts[o] || 0) + 1
    })
    return counts
  }, [cases])
  const outcome = filterStatus === 'Decided' && outcomeCounts[chosenOutcome] ? chosenOutcome : ''

  const [search, setSearch] = useSessionState('cases_search', '')
  const searchInputRef = useRef(null)
  const [sortBy, setSortBy] = usePersistedState('cases_sort', 'courtNo', SORT_OPTIONS.map(([v]) => v))
  const [view, setView] = usePersistedState('cases_view', 'cards', VIEW_OPTIONS.map(([v]) => v))
  const [columns, gridRef] = useGridColumns()
  const [filterCourt, setFilterCourt] = usePersistedState('cases_filter_court', 'All')
  const [filterNature, setFilterNature] = usePersistedState('cases_filter_nature', 'All')
  const [filterRelief, setFilterRelief] = usePersistedState('cases_filter_relief', 'All')
  const [filterCaseType, setFilterCaseType] = usePersistedState('cases_filter_case_type', 'All')
  const [filterDateFrom, setFilterDateFrom] = usePersistedState('cases_filter_date_from', '')
  const [filterDateTo, setFilterDateTo] = usePersistedState('cases_filter_date_to', '')
  const [filterDatePreset, setFilterDatePreset] = usePersistedState('cases_filter_date_preset', '')
  useEffect(() => {
    if (!filterDatePreset) return
    if (!DATE_PRESETS.some(([k]) => k === filterDatePreset)) { setFilterDatePreset(''); return }
    const [from, to] = presetRange(filterDatePreset)
    if (from !== filterDateFrom) setFilterDateFrom(from)
    if (to !== filterDateTo) setFilterDateTo(to)
  }, [filterDatePreset, filterDateFrom, filterDateTo, setFilterDateFrom, setFilterDateTo, setFilterDatePreset])
  const [filterMenuOpen, setFilterMenuOpen] = useState(false)
  const [activeFilterField, setActiveFilterField] = useState(null)
  const [filterPanelPos, setFilterPanelPos] = useState(null)
  const filterMenuRef = useRef(null)
  const filterPanelRef = useRef(null)
  const [openSections, setOpenSections] = useSessionState('cases_open_sections', { hearings: false, documents: false, evidence: false })

  useEffect(() => {
    if (caseWindowRequest == null) return
    setOpenSections({ hearings: false, documents: false, evidence: false })
    setWindowCaseId(caseWindowRequest)
    setCaseWindowRequest(null)
  }, [caseWindowRequest])

  function closeCaseFilterMenu() {
    setFilterMenuOpen(false)
    setActiveFilterField(null)
  }

  const positionFilterPanel = useCallback(() => {
    const wrap = filterMenuRef.current
    if (!wrap) return

    const wrapRect = wrap.getBoundingClientRect()
    const page = wrap.closest('.app-main')
    const pageRect = page ? page.getBoundingClientRect() : null
    const margin = 8

    const minLeft = Math.max(pageRect ? pageRect.left : 0, 0) + margin
    const maxRight = Math.min(pageRect ? pageRect.right : window.innerWidth, window.innerWidth) - margin

    const width = Math.max(160, Math.min(280, maxRight - minLeft))
    const left = Math.min(Math.max(wrapRect.right - width, minLeft), maxRight - width)

    const next = { left: Math.round(left - wrapRect.left), width }
    setFilterPanelPos(prev => (prev && prev.left === next.left && prev.width === next.width ? prev : next))
  }, [])

  useLayoutEffect(() => {
    if (filterMenuOpen) positionFilterPanel()
  })

  useLayoutEffect(() => {
    if (!filterMenuOpen) {
      setFilterPanelPos(null)
      return undefined
    }
    window.addEventListener('resize', positionFilterPanel)
    return () => window.removeEventListener('resize', positionFilterPanel)
  }, [filterMenuOpen, positionFilterPanel])

  function toggleFilterField(field) {
    setActiveFilterField(f => (f === field ? null : field))
  }

  function toggleSection(e, section) {
    e.stopPropagation()
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }))
  }

  async function confirmDeleteCase(e, c) {
    e.stopPropagation()
    if (await confirmDialog(
      `Delete case "${c.title}"? It will be removed from your cases, along with its documents and hearing history. This cannot be undone.`
    )) {
      handleDeleteCase(c.id)
    }
  }

  async function changeStatus(c, next) {
    if (!next || next === c.status) return

    const question = statusChangeQuestion(c, next, c.nextHearing)
    if (question && !(await confirmDialog({ title: 'Change case status?', message: question, confirmLabel: 'Yes, continue' }))) return

    handleUpdateCase(c.id, { status: next })
  }

  const searchedCases = useMemo(() => {
    let list = filteredCases

    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(c => {
        return (
          (c.title || '').toLowerCase().includes(q) ||
          (c.caseNo || '').toLowerCase().includes(q) ||
          (c.fileNo || '').toLowerCase().includes(q) ||
          (c.cnrNo || '').toLowerCase().includes(q) ||
          (c.opposingParty || '').toLowerCase().includes(q) ||
          (c.judgeName || '').toLowerCase().includes(q) ||
          (c.chequeNo || '').toLowerCase().includes(q) ||
          caseCourtLabel(c).toLowerCase().includes(q) ||
          caseClientNames(c, clients).some(name => name.toLowerCase().includes(q)) ||
          (c.nonClients || []).some(n => (n.name || '').toLowerCase().includes(q))
        )
      })
    }

    if (outcome) {
      list = list.filter(c => disposalGroupOf(c) === outcome)
    }

    if (filterCourt !== 'All') {
      list = list.filter(c => c.court === filterCourt)
    }

    if (filterNature !== 'All') {
      list = list.filter(c => caseNatureOf(c) === filterNature)
    }

    if (filterRelief !== 'All') {
      list = list.filter(c => (c.reliefSought || '') === filterRelief)
    }

    if (filterCaseType !== 'All') {
      list = list.filter(c => (c.caseType || '') === filterCaseType)
    }

    if (filterDateFrom) {
      list = list.filter(c => c.nextHearing && c.nextHearing >= filterDateFrom)
    }

    if (filterDateTo) {
      list = list.filter(c => c.nextHearing && c.nextHearing <= filterDateTo)
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'courtNo') return compareCourtNo(a, b) || compareHearing(a, b)
      if (sortBy === 'fileNo') return compareFileNo(a, b) || compareHearing(a, b)
      if (sortBy === 'updated') return compareUpdated(a, b) || compareHearing(a, b)
      if (sortBy === 'newest' || sortBy === 'oldest') return compareFiled(a, b, sortBy) || compareHearing(a, b)
      return compareHearing(a, b)
    })
  }, [filteredCases, search, sortBy, filterCourt, filterNature, filterRelief, filterCaseType, filterDateFrom, filterDateTo, clients, outcome])

  const casesStep = 16
  const openCaseIndex = selectedCase ? searchedCases.findIndex(c => c.id === selectedCase.id) : -1
  const {
    visible: visibleCases,
    remaining: casesRemaining,
    showMore: showMoreCases,
  } = useSeeMore(
    searchedCases,
    [filterStatus, outcome, search, sortBy, filterCourt, filterNature, filterRelief, filterCaseType, filterDateFrom, filterDateTo].join('|'),
    casesStep,
    openCaseIndex + 1,
    { columns }
  )

  const cardEls = useRef(new Map())
  const [firstCount, setFirstCount] = useState(FIRST_CARDS)
  const [allDrawn, setAllDrawn] = useState(false)
  useLayoutEffect(() => {
    const card = cardEls.current.values().next().value
    if (allDrawn || !card?.offsetHeight) return
    const rows = Math.ceil((window.innerHeight - card.getBoundingClientRect().top) / card.offsetHeight)
    setFirstCount(Math.max(rows * columns, FIRST_CARDS))
  }, [allDrawn, columns])
  useEffect(() => {
    let timer = 0
    const frame = requestAnimationFrame(() => { timer = setTimeout(() => startTransition(() => setAllDrawn(true)), 0) })
    return () => { cancelAnimationFrame(frame); clearTimeout(timer) }
  }, [])
  const displayCases = useMemo(() => {
    if (!allDrawn && !selectedCase) return visibleCases.slice(0, firstCount)
    const i = selectedCase ? visibleCases.findIndex(c => c.id === selectedCase.id) : -1
    if (i < 1 || i % columns === 0) return visibleCases
    const list = visibleCases.slice()
    const [opened] = list.splice(i, 1)
    list.splice(i - (i % columns), 0, opened)
    return list
  }, [visibleCases, selectedCase, allDrawn, firstCount, columns])

  const beforeRects = useRef(null)
  const openCardId = selectedCase?.id ?? null

  function scrollBoxOf(el) {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY
      if (o === 'auto' || o === 'scroll') return p
    }
    return null
  }
  function cardTargetTop(el) {
    const box = scrollBoxOf(el)
    const boxTop = box ? box.getBoundingClientRect().top : 0
    const bar = document.querySelector('.app-main .list-toolbar')
    const cs = bar ? getComputedStyle(bar) : null
    if (cs && cs.position === 'sticky') {
      const pad = box ? (parseFloat(getComputedStyle(box).paddingTop) || 0) : 0
      return boxTop + pad + (parseFloat(cs.top) || 0) + bar.offsetHeight + 8
    }
    return boxTop + 80
  }
  const reduceMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const openedByClick = useRef(false)

  useEffect(() => {
    if (openCardId == null) return
    let cancelled = false
    const byClick = openedByClick.current
    openedByClick.current = false
    const alignCard = el => {
      if (cancelled || !el.isConnected) return
      const target = cardTargetTop(el)
      const box = scrollBoxOf(el)
      el.style.scrollMarginTop = `${Math.round(target - (box ? box.getBoundingClientRect().top : 0))}px`
      if (Math.abs(el.getBoundingClientRect().top - target) > 4) {
        el.scrollIntoView({ behavior: byClick && !reduceMotion() ? 'smooth' : 'instant', block: 'start' })
      }
    }
    const t = setTimeout(() => {
      const el = cardEls.current.get(openCardId)
      if (!el) return
      const running = el.getAnimations ? el.getAnimations() : []
      const settle = byClick ? 200 : 0
      const go = () => setTimeout(() => alignCard(el), settle)
      if (running.length) Promise.allSettled(running.map(a => a.finished)).then(go)
      else go()
    }, 80)
    return () => { cancelled = true; clearTimeout(t) }
  }, [openCardId])

  function glide(el, frames, timing) {
    el.style.willChange = 'transform'
    const a = el.animate(frames, timing)
    const done = () => { el.style.willChange = '' }
    a.onfinish = done
    a.oncancel = done
    return a
  }

  function noteCardPositions() {
    const rects = new Map()
    cardEls.current.forEach((el, id) => rects.set(id, el.getBoundingClientRect()))
    beforeRects.current = rects
    openedByClick.current = true
  }

  useLayoutEffect(() => {
    const before = beforeRects.current
    beforeRects.current = null
    if (!before || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timing = { duration: 340, easing: 'cubic-bezier(0.22, 0.8, 0.25, 1)' }
    const vh = window.innerHeight
    const openEl = openCardId != null ? cardEls.current.get(openCardId) : null
    let scrolling = false
    if (openEl) {
      openEl.style.zIndex = '1'
      setTimeout(() => { openEl.style.zIndex = '' }, timing.duration)
    }
    if (openEl) {
      const delta = openEl.getBoundingClientRect().top - cardTargetTop(openEl)
      if (Math.abs(delta) > 4) { scrolling = true; (scrollBoxOf(openEl) || window).scrollBy({ top: delta, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
    }
    cardEls.current.forEach((el, id) => {
      const from = before.get(id)
      if (!from || !el.animate || (id === openCardId && scrolling)) return
      const to = el.getBoundingClientRect()
      if (id !== openCardId && (from.bottom < -80 && to.bottom < -80 || from.top > vh + 80 && to.top > vh + 80)) return
      const dx = from.left - to.left
      const dy = from.top - to.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
      glide(el,
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        timing
      )
    })
  }, [openCardId])

  const natureOptionsInUse = useMemo(
    () => [...new Set(filteredCases.map(c => caseNatureOf(c)).filter(Boolean))].sort(),
    [filteredCases]
  )

  const courtOptions = useMemo(() => {
    const all = [...courtTable.courtNames, ...courtTable.highCourts]
    const extra = [...new Set(filteredCases.map(c => c.court).filter(Boolean))].filter(n => !all.includes(n)).sort()
    return [...all, ...extra]
  }, [courtTable, filteredCases])

  const reliefOptionsInUse = useMemo(
    () => [...new Set(filteredCases.map(c => c.reliefSought).filter(Boolean))].sort(),
    [filteredCases]
  )

  const caseTypeOptionsInUse = useMemo(
    () => [...new Set(filteredCases.map(c => c.caseType).filter(Boolean))].sort(),
    [filteredCases]
  )

  const filterReliefChoices = filterNature !== 'All' ? reliefOptions(filterNature) : reliefOptionsInUse

  const hasCaseFilters =
    filterCourt !== 'All' || filterNature !== 'All' || filterRelief !== 'All' || filterCaseType !== 'All' ||
    !!filterDateFrom || !!filterDateTo

  const activeCaseFilterCount =
    (filterCourt !== 'All' ? 1 : 0) +
    (filterNature !== 'All' ? 1 : 0) +
    (filterRelief !== 'All' ? 1 : 0) +
    (filterCaseType !== 'All' ? 1 : 0) +
    (filterDateFrom || filterDateTo ? 1 : 0)

  const totalActiveCount = activeCaseFilterCount

  function changeFilterNature(value) {
    setFilterNature(value)
    setFilterRelief('All')
  }

  function clearFilterField(field) {
    if (field === 'court') setFilterCourt('All')
    if (field === 'nature') changeFilterNature('All')
    if (field === 'relief') setFilterRelief('All')
    if (field === 'caseType') setFilterCaseType('All')
    if (field === 'dateInterval') {
      setFilterDateFrom('')
      setFilterDateTo('')
      setFilterDatePreset('')
    }
  }

  function openCaseFromNoFile(c) {
    setOpenSections({ hearings: false, documents: false, evidence: false })
    setWindowCaseId(c.id)
  }

  function applyDatePreset(key) {
    if (filterDatePreset === key) {
      clearFilterField('dateInterval')
      return
    }
    const [from, to] = presetRange(key)
    setFilterDateFrom(from)
    setFilterDateTo(to)
    setFilterDatePreset(key)
  }

  const activeFilterChips = []
  if (filterCourt !== 'All') activeFilterChips.push({ field: 'court', label: 'Court', value: filterCourt })
  if (filterNature !== 'All') activeFilterChips.push({ field: 'nature', label: 'Case Nature', value: filterNature })
  if (filterRelief !== 'All') activeFilterChips.push({ field: 'relief', label: 'Relief Sought', value: filterRelief })
  if (filterCaseType !== 'All') activeFilterChips.push({ field: 'caseType', label: 'Case Type', value: filterCaseType })
  if (filterDateFrom || filterDateTo) {
    const from = filterDateFrom ? formatDisplayDate(filterDateFrom) : '…'
    const to = filterDateTo ? formatDisplayDate(filterDateTo) : '…'
    const presetLabel = DATE_PRESETS.find(([k]) => k === filterDatePreset)?.[1]
    activeFilterChips.push({ field: 'dateInterval', label: 'Hearing Date', value: presetLabel || `${from} → ${to}` })
  }

  function clearCaseFilters() {
    setFilterCourt('All')
    setFilterNature('All')
    setFilterRelief('All')
    setFilterCaseType('All')
    setFilterDateFrom('')
    setFilterDateTo('')
    setFilterDatePreset('')
  }

  function clearEverything() {
    clearCaseFilters()
  }

  const hiddenCheck = useRef({})
  hiddenCheck.current = { searchedCases, cases, search }
  useEffect(() => {
    if (!selectedCase) return
    const { searchedCases: shown, cases: all } = hiddenCheck.current
    if (!all.some(c => c.id === selectedCase.id)) return
    if (shown.some(c => c.id === selectedCase.id)) return
    setSearch('')
    setFilterStatus('All')
    clearCaseFilters()
  }, [selectedCase?.id, selectedCase != null && cases.some(c => c.id === selectedCase.id)])

  function renderCaseDetail(c) {
    const documents = (c.documents || []).filter(d => !isOrderDocument(d) && !isEvidenceDocument(d) && !isMiscDocument(d))
    const miscDocuments = (c.documents || []).filter(isMiscDocument)
    const caseTodos = todos
      .filter(t => t.caseId === c.id)
      .sort((a, b) => (a.status === 'Completed') - (b.status === 'Completed') || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
    const pendingTodos = caseTodos.filter(t => t.status !== 'Completed').length
    const today = new Date(new Date().toDateString())

    const renderDocRow = document => (
      <div
        key={document.id}
        className="case-detail__doc-row case-detail__doc-row--clickable"
        title="Open document"
        onClick={e => {
          e.stopPropagation()
          handleViewDocument(document)
        }}
      >
        <span className="case-detail__doc-icon">
          <Icon name="file" />
        </span>

        <div className="case-detail__doc-body">
          <p className="case-detail__doc-name">
            {documentTitle(document)}
            <DocInfoButton doc={document} />
          </p>

          <p className="case-detail__doc-meta">
            {documentTypeLabel(document) && `${documentTypeLabel(document)} • `}
            {document.size || 'Unknown size'}
            {' • '}
            {document.date || ''}
          </p>
        </div>

        <div className="case-detail__doc-actions">
          <button type="button"
            className="btn-outline btn-outline--sm"
            title="Open in this tab"
            onClick={e => {
              e.stopPropagation()
              handleViewDocument(document)
            }}
          >
            <Icon name="eye" /> Open
          </button>

          <button type="button"
            className="btn-icon btn-icon--danger"
            title="Delete document"
            onClick={async e => {
              e.stopPropagation()
              if (await confirmDialog(`Delete document "${documentTitle(document)}"?`)) {
                handleDeleteDocument(c.id, document.id)
              }
            }}
          >
            <Icon name="trash" />
          </button>
        </div>
      </div>
    )
    const evidence = (c.documents || []).filter(isEvidenceDocument)

    return (
      <>
        <div className="case-detail__actions case-detail__actions--top">
          <CaseStatusSelect
            id={`case-status-${c.id}`}
            status={c.status}
            onChange={next => changeStatus(c, next)}
          />

          <div className="case-detail__actions-right" data-no-compact>
            <button type="button"
              className="btn-outline"
              onClick={e => {
                e.stopPropagation()
                openEditCase(c)
              }}
            >
              <Icon name="edit" /> Edit Case
            </button>

            <button type="button"
              className="btn-outline btn-outline--danger"
              onClick={e => confirmDeleteCase(e, c)}
            >
              <Icon name="trash" /> Delete Case
            </button>
          </div>
        </div>

        {!c.clientId && !(c.additionalClients?.length) && !isClosedCase(c) && (
          <p className="case-detail__note"><Icon name="warning" />
            No client is linked to this case, so hearing reminders cannot be sent. Use Edit Case to add one.
          </p>
        )}

        {caseWarnings(c).map(n => (
          <p key={n.key} className="case-detail__note"><Icon name="warning" />{n.text}</p>
        ))}

        <CaseFields caseItem={c} clients={clients} showParties={false} withLastHearing />
        <CaseParties caseItem={c} clients={clients} />

        <div className={`exp-card${openSections.hearings ? ' exp-card--open' : ''}`}>
          <button type="button" className="exp-card__head" onClick={e => toggleSection(e, 'hearings')}>
            <div className="exp-card__avatar"><Icon name="calendar" /></div>
            <div className="exp-card__titles">
              <p className="exp-card__primary">Hearing History</p>
              <p className="exp-card__secondary">
                {(() => {
                  const n = hearingCountsByCase.get(c.id) || 0
                  return `${n} hearing${n !== 1 ? 's' : ''}`
                })()}
              </p>
            </div>
            <span className="exp-card__arrow"><Chevron open={!!openSections.hearings} /></span>
          </button>
          {openSections.hearings && (
            <div className="exp-card__body">
              <CaseHearings caseItem={c} />
            </div>
          )}
        </div>

        <div className={`exp-card${openSections.documents ? ' exp-card--open' : ''}`}>
          <button type="button" className="exp-card__head" onClick={e => toggleSection(e, 'documents')}>
            <div className="exp-card__avatar"><Icon name="file" /></div>
            <div className="exp-card__titles">
              <p className="exp-card__primary">Documents</p>
              <p className="exp-card__secondary">
                {documents.length + miscDocuments.length} file{documents.length + miscDocuments.length !== 1 ? 's' : ''}
              </p>
            </div>
            <span className="exp-card__arrow"><Chevron open={!!openSections.documents} /></span>
          </button>

          {openSections.documents && (
            <div className="exp-card__body">
              {documents.length === 0 && miscDocuments.length === 0 ? (
                <p className="case-card__info">
                  No documents attached
                </p>
              ) : (
                documents.map(renderDocRow)
              )}

              <MiscDocsSection
                docs={miscDocuments}
                renderRow={renderDocRow}
                nested
                open={!!openSections.misc}
                onToggle={e => toggleSection(e, 'misc')}
              />

              <div className="case-detail__actions">
                <button type="button"
                  className="btn-outline btn-outline--sm"
                  onClick={e => {
                    e.stopPropagation()
                    setUploadDocCaseId(c.id)
                  }}
                >
                  + Upload Document
                </button>
              </div>
            </div>
          )}
        </div>

        <div className={`exp-card${openSections.evidence ? ' exp-card--open' : ''}`}>
          <button type="button" className="exp-card__head" onClick={e => toggleSection(e, 'evidence')}>
            <div className="exp-card__avatar"><Icon name="film" /></div>
            <div className="exp-card__titles">
              <p className="exp-card__primary">Evidence</p>
              <p className="exp-card__secondary">
                {evidence.length} item{evidence.length !== 1 ? 's' : ''}
              </p>
            </div>
            <span className="exp-card__arrow"><Chevron open={!!openSections.evidence} /></span>
          </button>

          {openSections.evidence && (
            <div className="exp-card__body">
              <div className="case-detail__docs-label-row">
                <button type="button"
                  className="btn-outline btn-outline--sm"
                  onClick={e => {
                    e.stopPropagation()
                    setEvidenceCategory('Case')
                    setEvidenceTargetId(c.id)
                    setShowUploadEvidence(true)
                  }}
                >
                  + Upload Evidence
                </button>
              </div>

              {evidence.length === 0 ? (
                <p className="case-card__info">
                  No evidence attached
                </p>
              ) : (
                evidence.map(document => (
                  <div
                    key={document.id}
                    className="case-detail__doc-row case-detail__doc-row--clickable"
                    title="Open evidence"
                    onClick={e => {
                      e.stopPropagation()
                      handleViewDocument(document)
                    }}
                  >
                    <span className="case-detail__doc-icon">
                      <Icon name="film" />
                    </span>

                    <div className="case-detail__doc-body">
                      <p className="case-detail__doc-name">
                        {evidenceTitle(document)}
                        <DocInfoButton doc={document} />
                      </p>

                      <p className="case-detail__doc-meta">
                        {document.size || 'Unknown size'}
                        {' • '}
                        {document.date || ''}
                      </p>
                    </div>

                    <div className="case-detail__doc-actions">
                      <button type="button"
                        className="btn-outline btn-outline--sm"
                        title="Open in this tab"
                        onClick={e => {
                          e.stopPropagation()
                          handleViewDocument(document)
                        }}
                      >
                        <Icon name="eye" /> Open
                      </button>

                      <button type="button"
                        className="btn-icon btn-icon--danger"
                        title="Delete evidence"
                        onClick={async e => {
                          e.stopPropagation()
                          if (await confirmDialog(`Delete evidence "${evidenceTitle(document)}"?`)) {
                            handleDeleteDocument(c.id, document.id)
                          }
                        }}
                      >
                        <Icon name="trash" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {caseTodos.length > 0 && (
        <div className={`exp-card${openSections.todos ? ' exp-card--open' : ''}`}>
          <button type="button" className="exp-card__head" onClick={e => toggleSection(e, 'todos')}>
            <div className="exp-card__avatar"><Icon name="clipboard" /></div>
            <div className="exp-card__titles">
              <p className="exp-card__primary">To-Do</p>
              <p className="exp-card__secondary">
                {caseTodos.length} task{caseTodos.length !== 1 ? 's' : ''}
                {pendingTodos > 0 ? ` • ${pendingTodos} pending` : ''}
              </p>
            </div>
            <span className="exp-card__arrow"><Chevron open={!!openSections.todos} /></span>
          </button>

          {openSections.todos && (
            <div className="exp-card__body">
              {caseTodos.length === 0 ? (
                <p className="case-card__info">No to-dos linked to this case</p>
              ) : (
                caseTodos.map(todo => (
                  <div
                    key={todo.id}
                    className={`case-todo-row${todo.status === 'Completed' ? ' case-todo-row--done' : ''}`}
                    onClick={e => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      className="case-todo-row__check"
                      aria-label={`Mark "${todo.title}" as ${todo.status === 'Completed' ? 'pending' : 'completed'}`}
                      checked={todo.status === 'Completed'}
                      onChange={() => updateTodo(todo.id, { status: todo.status === 'Completed' ? 'Pending' : 'Completed' })}
                    />
                    <div className="case-todo-row__body">
                      <p className="case-todo-row__title">{todo.title}</p>
                      {todo.description && <p className="case-todo-row__desc">{todo.description}</p>}
                      <div className="case-todo-row__meta">
                        <span className="todo-status">{todo.status}</span>
                        {todo.category && <span className="todo-category-tag">{todo.category}</span>}
                        {todo.dueDate && (
                          <span className={`todo-due-date${todo.status !== 'Completed' && new Date(todo.dueDate) < today ? ' todo-due-date--overdue' : ''}`}>
                            <Icon name="calendar" /> {formatDay(todo.dueDate)}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      aria-label="Unlink from this case"
                      title="Unlink from this case"
                      onClick={() => updateTodo(todo.id, { clearCase: true, caseId: null })}
                    >
                      <Icon name="close" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
        )}

        {!isClosedCase(c) && (
        <div
          className="case-detail__whatsapp"
          onClick={e => e.stopPropagation()}
        >
          <p className="case-detail__docs-label">
            WhatsApp reminders
          </p>

          <div className="case-detail__whatsapp-row">
            <ToggleSwitch
              checked={caseRemindersOn(c)}
              disabled={!!whatsappBusy[`case-${c.id}`]}
              title={caseHasReminderNumber(c)
                ? undefined
                : 'No phone number saved — click to add one'}
              onChange={() => toggleCaseReminders(c)}
              label="Automatic reminder"
            />

            <button
              className="btn-outline btn-outline--sm"
              data-short="Remind"
              disabled={!c.nextHearing || !!whatsappBusy[`hearing-${c.id}`]}
              title={c.nextHearing
                ? 'Send the client a WhatsApp reminder now'
                : 'Set a next hearing date first'}
              onClick={() => sendHearingReminder(c)}
            >
              <Icon name="chat" /> Send reminder now
            </button>
          </div>

          <div className="case-detail__whatsapp-timing">
            <span className="case-detail__whatsapp-timing-label">Send it</span>
            <div
              className="wa-days-toggle"
              role="group"
              aria-label="Days before the hearing to send the automatic reminder"
            >
              <button aria-pressed={!!((c.reminderDaysBefore || 1) === 1)}
                type="button"
                className={`wa-days-toggle__btn${(c.reminderDaysBefore || 1) === 1 ? ' wa-days-toggle__btn--active' : ''}`}
                disabled={!caseRemindersOn(c) || !!whatsappBusy[`case-${c.id}`]}
                onClick={() => setCaseReminderDays(c, 1)}
              >
                1 day before
              </button>
              <button aria-pressed={!!((c.reminderDaysBefore || 1) === 2)}
                type="button"
                className={`wa-days-toggle__btn${(c.reminderDaysBefore || 1) === 2 ? ' wa-days-toggle__btn--active' : ''}`}
                disabled={!caseRemindersOn(c) || !!whatsappBusy[`case-${c.id}`]}
                onClick={() => setCaseReminderDays(c, 2)}
              >
                2 days before
              </button>
            </div>
          </div>
        </div>
        )}

        {!isAssociate && (
          <div className="case-detail__transactions">
            <button type="button"
              className="btn-outline case-detail__transactions-btn"
              onClick={e => {
                e.stopPropagation()
                setTransactionCaseId(c.id)
              }}
            >
              <span><Icon name="money" /> Transaction Details</span>
              <span className="case-detail__transactions-meta"><Chevron dir="right" /></span>
            </button>
          </div>
        )}
      </>
    )
  }

  return (
    <div style={windowOnly ? { display: 'none' } : undefined}>
      <div className="page-header cases-header">
        <div>
          <h1 className="page-title">Case Management</h1>
          <p className="page-subtitle">Track your cases, hearings and case details in one place</p>
        </div>

        <div className="page-header__actions" data-no-compact>
          <button type="button" className="btn-outline" aria-label="Import from eCourts" onClick={() => setImportOpen(true)}>
            <Icon name="upload" /> <span>Import<span className="wide-only"> from eCourts</span></span>
          </button>
          <button type="button" className="btn-outline" onClick={() => setScannerOpen(true)}>
            <Icon name="qr-scan" /> Scan QR
          </button>
          <button type="button"
            className="btn-gold"
            onClick={() => openAddCase()}
          >
            + Add Case
          </button>
        </div>
      </div>

      {noFileOpen && (
        <NoFileNumberModal
          cases={cases}
          onClose={() => setNoFileOpen(false)}
          onOpenCase={openCaseFromNoFile}
          onSave={async (id, fileNo, swap) => {
            const ok = await handleUpdateCase(id, swap ? { fileNo, exchangeFileNo: true } : { fileNo })
            if (ok && swap) {
              setCases(prev => prev.map(c => (c.id === swap.holder.caseId
                ? { ...c, fileNo: String(swap.handOver), fileSeq: swap.handOver } : c)))
            }
            return ok
          }}
        />
      )}

      {windowCase && (
        <ModalPortal>
          <div className="overlay" {...caseWindowHandlers}>
            <div className="modal modal--lg case-window" onClick={e => e.stopPropagation()}>
              <div className="modal__header">
                <div className="case-window__heading">
                  <span className="case-card__status">
                    <span className="case-card__status-dot" aria-hidden="true" style={{ background: STATUS_COLORS[windowCase.status] || '#999' }} />
                    {windowCase.status}{disposalOutcomeOf(windowCase) && ` · ${disposalOutcomeOf(windowCase)}`}
                  </span>
                  <h2 className="modal__title case-window__title">{windowCase.title}</h2>
                </div>
                <ShareButton iconOnly title={windowCase.title} getFields={() => caseShareFields(windowCase)} />
                <button aria-label="Close" title="Close" type="button" className="btn-icon" onClick={() => setWindowCaseId(null)}><Icon name="close" /></button>
              </div>
              <div className="case-window__body">
                <CaseSummaryFields caseItem={windowCase} />
                <div className="case-detail case-sheet">{renderCaseDetail(windowCase)}</div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {importOpen && (
        <ImportCasesModal
          items={importItems}
          onClose={() => setImportOpen(false)}
          onLoaded={list => { setImportItems(list); saveImported(list, importOwnerId); uploadImported(list) }}
          onClear={() => { setImportItems(null); forgetImported(importOwnerId) }}
          onAdd={item => {
            backToImport.current = true
            setImportOpen(false)
            openAddCase(item.cnr)
          }}
        />
      )}

      {scannerOpen && (
        <CnrScannerModal
          onClose={() => setScannerOpen(false)}
          onScan={cnr => {
            setScannerOpen(false)
            openAddCase(cnr)
          }}
        />
      )}

      <div className="status-tiles case-filters" role="group" aria-label="Cases by status" ref={chipsRef}>
        {STATUSES.map(status => (
          <button
            key={status}
            data-chip={status === 'Decided' ? 'disposed' : undefined}
            type="button"
            className={`status-tile${filterStatus === status ? ' status-tile--active' : ''}`}
            style={status === 'All' ? undefined : { '--tile-accent': STATUS_COLORS[status] }}
            onClick={() => chooseStatus(status)}
            aria-pressed={filterStatus === status}
          >
            <span className="status-tile__label">
              {status !== 'All' && <span className="status-tile__dot" aria-hidden="true" />}
              {status === 'All' ? 'All Cases' : status}
            </span>
            <span className="status-tile__value">{statusCounts[status] ?? 0}</span>
          </button>
        ))}
      </div>

      {filterStatus === 'Decided' && (
        <>
        <ChipBrace ref={braceRef} path={bracePath} />
        <div className="case-filters misc-subfilters case-outcomes" role="group" aria-label="Disposed off cases" ref={subChipsRef}>
          {['', ...DISPOSAL_GROUPS.filter(group => outcomeCounts[group])].map(value => (
            <button
              key={value || 'all'}
              type="button"
              className={`case-filter-btn${value ? ' case-filter-btn--tinted' : ''}${outcome === value ? ' case-filter-btn--active' : ''}`}
              style={value ? { '--chip-accent': DISPOSAL_GROUP_COLORS[value] } : undefined}
              onClick={() => setOutcome(value)}
              aria-pressed={outcome === value}
            >
              {value && <span className="case-filter-btn__dot" aria-hidden="true" />}
              {value || 'All'}
              <span className="case-filter-btn__count">{value ? outcomeCounts[value] ?? 0 : statusCounts.Decided}</span>
            </button>
          ))}
        </div>
        </>
      )}

      <div className="list-toolbar">
        <SearchInput
          ref={searchInputRef}
          placeholder="Search cases, CNR, court, judge, client…"
          title="Search by title, case no, file no, CNR, court, judge, client, or opposite party"
          value={search}
          onChange={setSearch}
        />

        <div className="case-filter-menu" ref={filterMenuRef}>
          <button
            type="button"
            className={`btn-outline${hasCaseFilters ? ' case-filter-menu__trigger--active' : ''}`}
            onClick={() => setFilterMenuOpen(o => !o)}
            aria-expanded={filterMenuOpen}
          >
            <Icon name="filter" /> Filter{hasCaseFilters && <span className="case-filter-menu__count">{activeCaseFilterCount}</span>}
          </button>

          {filterMenuOpen && (
            <>
              <div className="case-filter-menu__backdrop" onClick={closeCaseFilterMenu} />

              <div
                className="case-filter-menu__panel"
                ref={filterPanelRef}
                style={filterPanelPos
                  ? { left: filterPanelPos.left, right: 'auto', width: filterPanelPos.width }
                  : { visibility: 'hidden' }}
              >
                {CASE_FILTER_FIELDS.map(([field, label]) => {
                  let valueLabel = 'Any'
                  if (field === 'court') valueLabel = filterCourt === 'All' ? 'Any' : filterCourt
                  if (field === 'nature') valueLabel = filterNature === 'All' ? 'Any' : filterNature
                  if (field === 'relief') valueLabel = filterRelief === 'All' ? 'Any' : filterRelief
                  if (field === 'caseType') valueLabel = filterCaseType === 'All' ? 'Any' : filterCaseType
                  if (field === 'dateInterval') {
                    valueLabel = filterDateFrom || filterDateTo
                      ? (DATE_PRESETS.find(([k]) => k === filterDatePreset)?.[1]
                      || `${filterDateFrom ? formatShortDate(filterDateFrom) : '…'} → ${filterDateTo ? formatShortDate(filterDateTo) : '…'}`)
                      : 'Any'
                  }

                  const fieldActive = valueLabel !== 'Any'

                  return (
                    <div key={field} className="case-filter-menu__field">
                      <button
                        type="button"
                        className="case-filter-menu__row"
                        onClick={() => toggleFilterField(field)}
                      >
                        <span className="case-filter-menu__label">{label}</span>
                        <span className="case-filter-menu__value-wrap">
                          <span className="case-filter-menu__value">{valueLabel}</span>
                          {fieldActive && (
                            <span
                              role="button"
                              tabIndex={0}
                              className="case-filter-menu__field-clear"
                              title={`Remove ${label} filter`}
                              onClick={e => {
                                e.stopPropagation()
                                clearFilterField(field)
                              }}
                              onKeyDown={e => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  clearFilterField(field)
                                }
                              }}
                            >
                              <Icon name="close" />
                            </span>
                          )}
                        </span>
                      </button>

                      {activeFilterField === field && (
                        <div className="case-filter-menu__control">
                          {field === 'court' && (
                            <Dropdown
                              className="form-input"
                              value={filterCourt}
                              onChange={e => {
                                setFilterCourt(e.target.value)
                                setActiveFilterField(null)
                              }}
                            >
                              <option value="All">All Courts</option>
                              {renderCourtOptions(courtOptions)}
                            </Dropdown>
                          )}

                          {field === 'nature' && (
                            <Dropdown
                              className="form-input"
                              touchSearch={false}
                              value={filterNature}
                              onChange={e => {
                                changeFilterNature(e.target.value)
                                setActiveFilterField(null)
                              }}
                            >
                              <option value="All">All Case Natures</option>
                              {(natureOptionsInUse.length ? natureOptionsInUse : CASE_NATURES).map(n => (
                                <option key={n} value={n}>{n}</option>
                              ))}
                            </Dropdown>
                          )}

                          {field === 'relief' && (
                            <Dropdown
                              className="form-input"
                              value={filterRelief}
                              onChange={e => {
                                setFilterRelief(e.target.value)
                                setActiveFilterField(null)
                              }}
                            >
                              <option value="All">All Reliefs Sought</option>
                              {filterReliefChoices.map(r => (
                                <option key={r} value={r}>{r}</option>
                              ))}
                            </Dropdown>
                          )}

                          {field === 'caseType' && (
                            <Dropdown
                              className="form-input"
                              value={filterCaseType}
                              onChange={e => {
                                setFilterCaseType(e.target.value)
                                setActiveFilterField(null)
                              }}
                            >
                              <option value="All">All Case Types</option>
                              {caseTypeOptionsInUse.map(t => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </Dropdown>
                          )}

                          {field === 'dateInterval' && (
                            <div className="case-filter-menu__date-range">
                              <div className="case-filter-menu__presets">
                                {DATE_PRESETS.map(([key, label]) => (
                                  <button aria-pressed={!!(filterDatePreset === key)}
                                    key={key}
                                    type="button"
                                    className={`case-filter-btn${filterDatePreset === key ? ' case-filter-btn--active' : ''}`}
                                    onClick={() => applyDatePreset(key)}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                              <label className="case-filter-menu__date-row">
                                <span className="case-filter-menu__date-label">From</span>
                                <ClearableDateInput

                                  className="form-input"
                                  value={filterDateFrom}
                                  onChange={e => { setFilterDateFrom(e.target.value); setFilterDatePreset('') }}
                                />
                              </label>
                              <label className="case-filter-menu__date-row">
                                <span className="case-filter-menu__date-label">To</span>
                                <ClearableDateInput

                                  className="form-input"
                                  value={filterDateTo}
                                  onChange={e => { setFilterDateTo(e.target.value); setFilterDatePreset('') }}
                                />
                              </label>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}

                {hasCaseFilters && (
                  <button
                    type="button"
                    className="btn-outline case-filter-menu__clear"
                    onClick={clearCaseFilters}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <div className="case-filter-menu case-filter-menu--nofile">
          <button type="button" className="btn-outline" onClick={() => setNoFileOpen(true)}
            title="Open cases that have no file number">
            <Icon name="file" /> No File No.{noFileCount > 0 ? ` (${noFileCount})` : ''}
          </button>
        </div>

        <span className="list-toolbar__break" aria-hidden="true" />

        <div className="sort-control sort-control--view">
          <label htmlFor="cases-view">View:</label>
          <Dropdown
            id="cases-view"
            searchable={false}
            className="form-input"
            value={view}
            onChange={e => setView(e.target.value)}
          >
            {VIEW_OPTIONS.map(([value, label, icon]) => (
              <option key={value} value={value} data-icon={icon}>{label}</option>
            ))}
          </Dropdown>
        </div>

        <div className="sort-control">
          <label htmlFor="cases-sort">Sort:</label>
          <Dropdown
            id="cases-sort"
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

      {totalActiveCount > 0 && (
        <div className="case-filter-chips">
          <span className="case-filter-summary" role="status">
            {totalActiveCount} filter{totalActiveCount !== 1 ? 's' : ''} on
          </span>
          {activeFilterChips.map(chip => (
            <span key={chip.field} className="case-filter-chip">
              <span className="case-filter-chip__text">
                <strong>{chip.label}:</strong> {chip.value}
              </span>
              <button
                type="button"
                className="case-filter-chip__remove"
                title={`Remove ${chip.label} filter`}
                aria-label={`Remove ${chip.label} filter`}
                onClick={() => clearFilterField(chip.field)}
              >
                <Icon name="close" />
              </button>
            </span>
          ))}
          <button type="button" className="case-filter-chips__clear" onClick={clearEverything}>
            Clear all
          </button>
        </div>
      )}

      <div className={`case-list case-list--${view}`} ref={gridRef}>
        {view === 'list' && displayCases.length > 0 && displayCases[0].id !== openCardId && (
          <div className="case-list__head" aria-hidden="true">
            <div className="case-list__head-row">
              <span>Case</span><span>Case No</span><span>Court</span><span>File No</span><span>Next Hearing</span>
            </div>
          </div>
        )}

        {displayCases.map(c => {
          const expanded = selectedCase?.id === c.id

          return (
            <div
              key={c.id}
              ref={el => { if (el) cardEls.current.set(c.id, el); else cardEls.current.delete(c.id) }}
              className={`card case-card${expanded ? ' case-card--open' : ` case-card--${view}`}`}
              style={{ '--case-accent': STATUS_COLORS[c.status] || '#999', scrollMarginTop: 80 }}
              onClick={e => {
                if (!e.currentTarget.contains(e.target) || e.target.closest('.case-detail')) return
                noteCardPositions()
                setOpenSections({ hearings: false, documents: false, evidence: false })
                setSelectedCase(expanded ? null : c)
              }}
            >
              {!expanded && (
                <div className="case-card__share">
                  <ShareButton iconOnly title={c.title} getFields={() => caseShareFields(c)} />
                </div>
              )}

              <div className="case-card__header">
                <div className="case-card__left">

                  <div className="case-card__meta-row">
                    <span className="case-card__status">
                      <span className="case-card__status-dot" aria-hidden="true" />
                      {c.status}{disposalOutcomeOf(c) && ` · ${disposalOutcomeOf(c)}`}
                    </span>
                  </div>

                  <h3 className="case-card__title">
                    <span role="button" tabIndex={0} aria-expanded={expanded}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click() } }}>
                      {c.title}
                    </span>
                    {expanded && <ShareButton iconOnly title={c.title} getFields={() => caseShareFields(c)} />}
                  </h3>

                  {!expanded && (view === 'cards' ? <CaseSummaryFields caseItem={c} /> : <CaseBriefFields caseItem={c} />)}
                </div>

                {view === 'cards' && !expanded && (isClosedCase(c) || !c.nextHearing) && (
                  <CardStrip label={isClosedCase(c) ? c.status : 'Next Hearing'} value={isClosedCase(c) ? (c.decisionDate ? formatDisplayDate(c.decisionDate) : 'Date not recorded') : 'Not scheduled'} />
                )}

                {c.nextHearing && !isClosedCase(c) && (
                  <NextHearingBox
                    date={c.nextHearing}
                    refreshTitle="Refresh the next hearing date from eCourts"
                    onRefresh={() => refreshCardHearing(c)}
                    busyPath={`/cases/${c.id}/refresh-hearing`}
                  />
                )}
              </div>

              {expanded && (
                <div className="case-detail case-sheet">
                  {renderCaseDetail(c)}
                </div>
              )}
            </div>
          )
        })}

        <SeeMore remaining={casesRemaining} onClick={showMoreCases} />

        {!dataLoaded && cases.length === 0 && <CaseCards view={view} />}

        {searchedCases.length === 0 && (dataLoaded || cases.length > 0) && (
          <div className="empty-state">
            <div className="empty-state__icon">
              <Icon name="folder" duotone />
            </div>

            {cases.length === 0 ? (
              <>
                <p className="empty-state__title">No cases yet</p>
                <p className="empty-state__desc">Add your first case to start tracking hearings and documents.</p>
                <div className="u-actions-center">
                  <button type="button" className="btn-gold" onClick={() => openAddCase()}>+ Add Case</button>
                </div>
              </>
            ) : (
              <>
                <p className="empty-state__title">No cases found</p>
                <p className="empty-state__desc">
                  {filterStatus !== 'All' ? `Showing ${outcome || filterStatus} cases only. ` : ''}
                  Nothing matches your current search or filters.
                </p>
                <div className="u-actions-center">
                  {filterStatus !== 'All' && (
                    <button type="button" className="btn-outline btn-outline--sm" onClick={() => chooseStatus('All')}>Show all cases</button>
                  )}
                  {search && (
                    <button type="button" className="btn-outline btn-outline--sm" onClick={() => setSearch('')}>Clear search</button>
                  )}
                  {hasCaseFilters && (
                    <button type="button" className="btn-outline btn-outline--sm" onClick={clearCaseFilters}>Clear filters</button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}