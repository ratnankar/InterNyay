import { haptic } from '../utils/haptics'
import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react'
import { isMiscOnlyHearing } from '../components/misc/miscUtils'
import { useLocation, useNavigate } from 'react-router-dom'
import { AUTH_PATHS, CORPORATE_AUTH_PATHS, authTabFromPath, isAdminPath, isCorporatePath, navToPath, parseNavPath } from '../routes/paths'
import { caseCreatedDate, formatDate, hearingDateProblem } from '../utils/dateUtils'
import { indianPhoneError, emailError } from '../utils/validators'
import { isSameClient, cleanOtherNames } from '../utils/clientMatch'
import { passwordProblem } from '../utils/passwordPolicy'
import useWhatsApp from '../hooks/useWhatsApp'
import { isHighCourt, isJuvenileBoard, splitCaseCourt, loadCourts, resetCourts, loadCourtPreferences, resetCourtPreferences } from '../constants/courts'
import { WITHDRAWN_STATUS, WITHDRAWN_OUTCOME } from '../constants/data'
import { statusChangeQuestion } from '../utils/caseStatus'
import {
  AUTO_SUBTYPES,
  SIDE_ACCUSED,
  PARTY_SIDES,
  SIDE_COMPLAINANT,
  composeCaseTitle,
  renameInCaseTitle,
  guessOpposingParty,
  isNiAct138Complaint,
  isPoliceChallan,
  sideOfSubType,
  sideSubType,
} from '../constants/caseCatalog'
import { caseFeeSummary, cleanHearingFees, cleanStageFees } from '../utils/feeUtils'
import { hasCorporatePanelClient, caseClientNames, caseHasClient, clientNameInCase } from '../utils/caseClients'
import { toFormParty, toRequestParty, nonClientsOf, swapOurSide } from '../utils/caseParties'
import { cnrCaseTitle, detectSide, sameName, courtNameOf } from '../utils/cnrPrefill'
import { isMaskedName, unmaskTitle } from '../utils/maskedNames'
import {
  auth as authApi,
  cases as casesApi,
  clients as clientsApi,
  tasks as tasksApi,
  taskCategories as taskCategoriesApi,
  hearings as hearingsApi,
  documents as documentsApi,
  holidays as holidaysApi,
  noHearingDates as noHearingDatesApi,
  hearingLimits as hearingLimitsApi,
  miscApplications as miscApplicationsApi,
  contact as contactApi
} from '../services/api'
import { CONTACT_CATEGORY_PLANS } from '../constants/contact'
import { getErrorMessage } from '../utils/errorMessages'
import { onLiveRefresh } from '../utils/liveRefresh'
import { loadOptions, useOptionsVersion } from '../constants/optionsStore'
import { downloadNameOf } from '../utils/documentUtils'
import { getAccounts, rememberAccount, syncActiveAccount, forgetAccountByToken, activateAccount } from '../utils/accounts'
import { confirmDialog } from '../utils/confirmDialog'
import { clearSessionState } from '../utils/sessionStore'
import { clearSavedResults } from '../utils/ecourtSaved'
import { clearImported } from '../utils/myCasesImport'
import { cleanCnr } from '../utils/text'

function savedCaseStatus() {
  try {
    const user = JSON.parse(localStorage.getItem('internyay_user') || 'null')
    const saved = user?.id ? localStorage.getItem(`internyay_case_status_${user.id}`) : null
    return ['Pending', 'On Hold', 'Decided', 'Withdrawn'].includes(saved) ? saved : 'All'
  } catch {
    return 'All'
  }
}

const AppContext = createContext(null)

const EMPTY_CLIENT_FORM = {
  name: '',
  email: '',
  whatsappPhone: '',
  additionalPhone: '',
  address: '',
  relationType: 'S/o',
  relationName: '',
  otherNames: [],
  type: 'INDIVIDUAL',
  customLabel: '',
  profilePicture: ''
}

const EMPTY_REG_FORM = {
  accountType: 'ADVOCATE',
  name: '',
  barNo: '',
  email: '',
  phone: '',
  specialization: '',
  advocateCode: '',
  password: '',
  confirmPassword: ''
}

const EMPTY_FORGOT_FORM = {
  email: '',
  accountType: 'ADVOCATE',
  otp: '',
  newPassword: '',
  confirmPassword: ''
}

const EMPTY_FEE_FORM = {
  feeType: 'TOTAL',
  totalFeeAmount: '',
  totalFeeAmountDate: '',
  totalFeePaid: false,
  initialAmount: '',
  initialAmountDate: '',
  initialPaid: false,
  dateWiseAmount: '',
  hearingFees: [],
  stageFees: []
}

const EMPTY_CASE_FORM = {
  title: '',
  titleEdited: false,
  clientSide: SIDE_COMPLAINANT,

  opponents: [],
  nonClients: [],
  markedParties: {},
  clientCaseNames: {},

  caseNo: '',

  fileNo: '',
  fileSeq: null,
  fileNoOrigin: 'new',
  fileNoManual: false,
  noFileNo: false,
  exchangeFileNo: false,
  fileNoOriginal: '',

  addMode: 'MANUAL',
  cnrDetail: null,
  lookupToken: '',

  cnrNo: '',
  filingDate: '',
  caseStage: '',
  actsSections: '',
  registrationDate: '',
  firstHearingDate: '',
  decisionDate: '',
  disposalNature: '',
  court: '',
  district: '',
  courtNo: '',
  building: '',
  floor: '',

  caseNature: 'Civil',
  reliefSought: '',
  caseType: '',

  firNo: '',
  firSection: '',
  policeStation: '',

  chequeNo: '',
  chequeDate: '',
  memoDate: '',
  bouncingReason: '',
  claimAmount: '',
  noticeDate: '',

  nextHearing: '',
  description: '',

  ...EMPTY_FEE_FORM
}

export function AppProvider({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const locationRef = useRef(location)
  locationRef.current = location

  const isAdminRoute = isAdminPath(location.pathname)

  const [loggedIn, setLoggedIn] = useState(
    !!localStorage.getItem('internyay_token')
  )

  const [currentUser, setCurrentUser] = useState(null)
  const authPage = authTabFromPath(location.pathname)
  const isCorporateRoute = isCorporatePath(location.pathname)
  const setAuthPage = useCallback(tab => {
    const paths = isCorporatePath(locationRef.current.pathname) ? CORPORATE_AUTH_PATHS : AUTH_PATHS
    navigate(paths[tab] || paths.login, { replace: true, state: locationRef.current.state })
  }, [navigate])
  const [authError, setAuthError] = useState(() => {
    try {
      return sessionStorage.getItem('internyay_notice') || ''
    } catch { return '' }
  })

  useEffect(() => {
    try { sessionStorage.removeItem('internyay_notice') } catch {}
  }, [])

  const [planPromptOpen, setPlanPromptOpen] = useState(false)

  const [courtPromptOpen, setCourtPromptOpen] = useState(false)

  const [justSignedOut, setJustSignedOut] = useState(false)
  useEffect(() => {
    if (justSignedOut && !loggedIn && location.pathname === '/') setJustSignedOut(false)
  }, [justSignedOut, loggedIn, location.pathname])

  useEffect(() => {
    document.documentElement.classList.toggle('has-session', !!loggedIn)
  }, [loggedIn])

  const isAdmin =
    String(currentUser?.role || '').toUpperCase() === 'ADMIN'

  const isAssociate =
    String(currentUser?.role || '').toUpperCase() === 'ASSOCIATE'

  const [loginForm, setLoginForm] = useState({
    email: '',
    password: ''
  })

  const [loginType, setLoginTypeState] = useState(() => {
    try {
      return localStorage.getItem('internyay_login_type') === 'ASSOCIATE' ? 'ASSOCIATE' : 'ADVOCATE'
    } catch { return 'ADVOCATE' }
  })

  function setLoginType(type) {
    setLoginTypeState(type)
    try { localStorage.setItem('internyay_login_type', type) } catch {}
  }

  useEffect(() => {
    setRegForm(f => {
      const wanted = isCorporatePath(location.pathname) ? 'CORPORATE' : (f.accountType === 'CORPORATE' ? 'ADVOCATE' : f.accountType)
      return f.accountType === wanted ? f : { ...f, accountType: wanted }
    })
  }, [location.pathname])

  const [regForm, setRegForm] = useState(EMPTY_REG_FORM)

  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [otpVerifiedEmail, setOtpVerifiedEmail] = useState('')
  const [otpSending, setOtpSending] = useState(false)
  const [otpVerifying, setOtpVerifying] = useState(false)
  const [otpResendInSec, setOtpResendInSec] = useState(0)

  const otpVerified = !!regForm.email && regForm.email.trim() === otpVerifiedEmail

  useEffect(() => {
    if (otpResendInSec <= 0) return
    const t = setInterval(() => setOtpResendInSec(s => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [otpResendInSec])

  const [isResettingPassword, setIsResettingPassword] = useState(false)

  const [forgotForm, setForgotForm] = useState(EMPTY_FORGOT_FORM)
  const [forgotOtpSent, setForgotOtpSent] = useState(false)
  const [forgotSending, setForgotSending] = useState(false)
  const [forgotResetting, setForgotResetting] = useState(false)
  const [forgotResendInSec, setForgotResendInSec] = useState(0)

  useEffect(() => {
    if (forgotResendInSec <= 0) return
    const t = setInterval(() => setForgotResendInSec(s => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [forgotResendInSec])

  const [isChangingEmail, setIsChangingEmail] = useState(false)

  const [emailChangeForm, setEmailChangeForm] = useState({
    newEmail: '',
    password: '',
    otp: ''
  })
  const [emailChangeOtpSent, setEmailChangeOtpSent] = useState(false)
  const [emailChangeSending, setEmailChangeSending] = useState(false)
  const [emailChangeConfirming, setEmailChangeConfirming] = useState(false)
  const [emailChangeResendInSec, setEmailChangeResendInSec] = useState(0)

  useEffect(() => {
    if (emailChangeResendInSec <= 0) return
    const t = setInterval(() => setEmailChangeResendInSec(s => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [emailChangeResendInSec])

  const [isEditingProfile, setIsEditingProfile] = useState(false)

  const [profileForm, setProfileForm] = useState({
    name: '',
    barNo: '',
    phone: '',
    specialization: '',
    chamber: '',
    profilePicture: ''
  })

  const [isChangingPassword, setIsChangingPassword] = useState(false)

  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  })

  const activeNav = parseNavPath(location.pathname).nav

  const setActiveNav = useCallback(id => {
    navigate(navToPath(id, isAdminPath(locationRef.current.pathname)))
  }, [navigate])

  const [pendingDetail, setPendingDetail] = useState(() => {
    const { nav, detail } = parseNavPath(location.pathname)
    return detail ? { nav, id: detail } : null
  })
  const [dataLoaded, setDataLoaded] = useState(false)
  useOptionsVersion()

  const [transactionsUnlocked, setTransactionsUnlocked] = useState(false)

  useEffect(() => {
    if (activeNav !== 'transactions') setTransactionsUnlocked(false)
  }, [activeNav])

  function unlockTransactions() {
    setTransactionsUnlocked(true)
  }

  function updateCurrentUser(updated) {
    const merged = { ...currentUser, ...updated }
    setCurrentUser(merged)
    localStorage.setItem('internyay_user', JSON.stringify(merged))
  }

  const [clients, setClients] = useState([])
  const [cases, setCases] = useState([])
  const [todos, setTodos] = useState([])
  const [taskCategories, setTaskCategories] = useState([])

  const [calendarDate, setCalendarDate] = useState(new Date())
  const [calendarViewDate, setCalendarViewDate] = useState(new Date())

  const [holidays, setHolidays] = useState([])

  const [noHearingDates, setNoHearingDates] = useState(() => new Set())
  const [noHearingReasons, setNoHearingReasons] = useState(() => new Map())

  function applyNoHearingList(list) {
    const rows = Array.isArray(list) ? list : []
    const dates = rows.map(r => (typeof r === 'string' ? r : r?.date)).filter(Boolean)
    setNoHearingDates(new Set(dates))
    setNoHearingReasons(new Map(rows.filter(r => r && typeof r === 'object' && r.reason).map(r => [r.date, r.reason])))
  }

  const [hearingLimits, setHearingLimits] = useState({ defaultLimit: null, overrides: {} })

  function applyHearingLimits(data) {
    setHearingLimits({
      defaultLimit: data?.defaultLimit ?? null,
      overrides: data?.overrides && typeof data.overrides === 'object' ? data.overrides : {},
    })
  }

  async function fetchHearingLimits() {
    try {
      applyHearingLimits(await hearingLimitsApi.get())
    } catch {
      applyHearingLimits(null)
    }
  }

  async function saveDefaultHearingLimit(limit) {
    try {
      applyHearingLimits(await hearingLimitsApi.setDefault(limit))
      addToast(limit == null ? 'Usual daily limit removed' : `Usual daily limit set to ${limit}`)
      return true
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not save the hearing limit'), 'error')
      return false
    }
  }

  async function saveHearingLimitForDate(dateStr, limit) {
    try {
      applyHearingLimits(limit == null
        ? await hearingLimitsApi.resetDate(dateStr)
        : await hearingLimitsApi.setForDate(dateStr, limit))
      await fetchNoHearingDates()
      addToast(limit == null ? 'Limit removed for this date'
        : limit === 0 ? 'Marked as a no-hearing date (limit 0)'
        : `Limit for this date set to ${limit}`)
      return true
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not save the hearing limit'), 'error')
      return false
    }
  }

  async function loadAllHearings() {
    const PAGE_SIZE = 1000
    const MAX_PAGES = 50
    const all = []
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await hearingsApi.list({ size: PAGE_SIZE, page })
      if (Array.isArray(res)) return res
      const rows = res?.content || []
      all.push(...rows)
      if (res?.last !== false || rows.length === 0) break
    }
    return all
  }

  async function fetchHearingRecords() {
    try {
      setHearingRecords(await loadAllHearings())
    } catch (e) {
      console.error('Could not load hearing history for the calendar', e)
    }
    setHearingsVersion(v => v + 1)

    await fetchMiscHearingData()
  }

  async function fetchMiscHearingData(quiet = false) {
    try {
      const counts = await miscApplicationsApi.hearingCounts()
      setMiscHearingCounts(new Map(Object.entries(counts || {}).map(([id, n]) => [Number(id), Number(n) || 0])))
    } catch {
      if (!quiet) setMiscHearingCounts(new Map())
    }

    try {
      const byDate = await miscApplicationsApi.hearingDates()
      setMiscHearingCaseIdsByDate(new Map(Object.entries(byDate || {}).map(([date, ids]) => [date, new Set(ids)])))
    } catch {
      if (!quiet) setMiscHearingCaseIdsByDate(new Map())
    }
  }

  async function fetchHolidays() {
    try {
      const data = await holidaysApi.list()
      setHolidays(Array.isArray(data) ? data : [])
    } catch {
      setHolidays([])
    }
  }

  async function fetchNoHearingDates() {
    try {
      applyNoHearingList(await noHearingDatesApi.list())
    } catch {
      applyNoHearingList([])
    }
  }

  async function toggleNoHearingDate(dateStr, reason) {
    const wasMarked = noHearingDates.has(dateStr)

    try {
      if (wasMarked) await noHearingDatesApi.unmark(dateStr)
      else           await noHearingDatesApi.mark(dateStr, reason)

      setNoHearingDates(prev => {
        const next = new Set(prev)
        if (wasMarked) next.delete(dateStr)
        else           next.add(dateStr)
        return next
      })
      setNoHearingReasons(prev => {
        const next = new Map(prev)
        const text = (reason || '').trim()
        if (!wasMarked && text) next.set(dateStr, text)
        else                    next.delete(dateStr)
        return next
      })

      if (!wasMarked) fetchHearingLimits()

      addToast(wasMarked ? 'Cross removed' : 'Marked as a no-hearing date')
      return true
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not update the calendar'), 'error')
      return false
    }
  }

  async function updateNoHearingReason(dateStr, reason) {
    try {
      const text = (reason || '').trim()
      await noHearingDatesApi.mark(dateStr, text)
      setNoHearingReasons(prev => {
        const next = new Map(prev)
        if (text) next.set(dateStr, text)
        else      next.delete(dateStr)
        return next
      })
      addToast(text ? 'Reason saved' : 'Reason removed')
      return true
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not save the reason'), 'error')
      return false
    }
  }

  const [showAddCase, setShowAddCase] = useState(false)
  const [scanCnr, setScanCnr] = useState('')
  const [fetchedCnr, setFetchedCnr] = useState(null)
  const [showAddClient, setShowAddClient] = useState(false)
  const [uploadDocCaseId, setUploadDocCaseId] = useState(null)
  const [docPreview, setDocPreview] = useState(null)

  const [selectedCase, setSelectedCase] = useState(null)
  const [filterStatus, setFilterStatus] = useState(savedCaseStatus)

  const [nextHearingCaseId, setNextHearingCaseId] = useState(null)

  const [hearingsVersion, setHearingsVersion] = useState(0)
  const [monthHearings, setMonthHearings] = useState([])

  const [expandedHearingCaseId, setExpandedHearingCaseId] = useState(null)

  const [judgeLeaveJumpQuery, setJudgeLeaveJumpQuery] = useState(null)

  const [hearingRecords, setHearingRecords] = useState([])

  const [miscHearingCounts, setMiscHearingCounts] = useState(() => new Map())
  const [miscHearingCaseIdsByDate, setMiscHearingCaseIdsByDate] = useState(() => new Map())

  const [transactionCaseId, setTransactionCaseId] = useState(null)

  const [selectedClient, setSelectedClient] = useState(null)
  const [clientEditRequest, setClientEditRequest] = useState(null)
  function openClientForEdit(client) {
    setClientEditRequest(client.id)
    setSelectedClient(client)
  }

  const selectedCaseRef = useRef(null)
  const prevNavRef = useRef(null)
  selectedCaseRef.current = selectedCase
  const selectedClientRef = useRef(null)
  selectedClientRef.current = selectedClient

  useEffect(() => {
    if (!pendingDetail || !dataLoaded || !loggedIn) return
    const cur = parseNavPath(location.pathname)
    if (cur.nav !== pendingDetail.nav || cur.detail !== pendingDetail.id) {
      setPendingDetail(null)
      return
    }
    const sameId = item => String(item.id) === pendingDetail.id
    const item = (pendingDetail.nav === 'cases' ? cases : clients).find(sameId)
    if (item) {
      if (pendingDetail.nav === 'cases') setSelectedCase(item)
      else setSelectedClient(item)
    } else {
      addToast(pendingDetail.nav === 'cases'
        ? 'That case could not be found in your account'
        : 'That client could not be found in your account', 'error')
      navigate('/' + pendingDetail.nav, { replace: true })
    }
    setPendingDetail(null)
  }, [pendingDetail, dataLoaded, loggedIn, cases, clients, location.pathname, navigate])

  useEffect(() => {
    const { nav, detail } = parseNavPath(location.pathname)
    const prevNav = prevNavRef.current
    prevNavRef.current = nav
    if (nav === 'cases') {
      if (detail) {
        if (String(selectedCaseRef.current?.id) !== detail) {
          setPendingDetail(prev => (prev && prev.nav === nav && prev.id === detail ? prev : { nav, id: detail }))
        }
      } else if (prevNav !== 'cases' && selectedCaseRef.current) {
        navigate('/cases/' + encodeURIComponent(selectedCaseRef.current.id), { replace: true })
      } else {
        setSelectedCase(null)
      }
    }
    if (nav === 'clients' && detail) {
      if (String(selectedClientRef.current?.id) !== detail) {
        setPendingDetail(prev => (prev && prev.nav === nav && prev.id === detail ? prev : { nav, id: detail }))
      }
    } else {
      setSelectedClient(null)
    }
  }, [location.pathname])

  useEffect(() => {
    if (!loggedIn || isAdmin || isAdminRoute || pendingDetail) return
    const { nav, detail } = parseNavPath(locationRef.current.pathname)
    if (nav !== 'cases' && nav !== 'clients') return
    const selected = nav === 'cases' ? selectedCase : selectedClient
    const want = selected?.id != null ? String(selected.id) : null
    if ((detail || null) !== want) {
      navigate('/' + nav + (want != null ? '/' + encodeURIComponent(want) : ''))
    }
  }, [selectedCase, selectedClient, pendingDetail, loggedIn, isAdmin, isAdminRoute, navigate])

  function openCase(c) {
    setSelectedCase(c)
    navigate('/cases/' + encodeURIComponent(c.id))
  }
  const [caseWindowRequest, setCaseWindowRequest] = useState(null)
  function openCaseWindow(c, { stay = false } = {}) {
    setFilterStatus('All')
    setSelectedCase(null)
    setCaseWindowRequest(c.id)
    if (!stay) navigate('/cases')
  }
  const [invoiceCaseId, setInvoiceCaseId] = useState(null)

  const [newCaseForm, setNewCaseForm] = useState({ ...EMPTY_CASE_FORM })

  const [editingCaseId, setEditingCaseId] = useState(null)

  const [caseClients, setCaseClients] = useState([])
  const caseClientId = caseClients[0]?.id ?? null

  const [caseClientSubTypes, setCaseClientSubTypes] = useState({})

  const [markTarget, setMarkTarget] = useState(null)

  const [feeOnlyCaseId, setFeeOnlyCaseId] = useState(null)
  const [feeOnlyForm, setFeeOnlyForm] = useState({ ...EMPTY_FEE_FORM })
  const [feeOnlyFocusDate, setFeeOnlyFocusDate] = useState(null)
  const [feeOnlyReadOnly, setFeeOnlyReadOnly] = useState(false)

  const [newClientForm, setNewClientForm] = useState({ ...EMPTY_CLIENT_FORM })

  useEffect(() => {
    if (showAddClient) return
    setNewClientForm({ ...EMPTY_CLIENT_FORM })
    setMarkTarget(null)
  }, [showAddClient])

  const [docName, setDocName] = useState('')
  const [docType, setDocType] = useState('')
  const fileRef = useRef()

  const [uploadDocClientId, setUploadDocClientId] = useState(null)
  const [clientDocName, setClientDocName] = useState('')
  const [clientDocType, setClientDocType] = useState('')
  const [clientDocTypeCustom, setClientDocTypeCustom] = useState('')
  const clientFileRef = useRef()

  const [advocateDocs, setAdvocateDocs] = useState([])
  const [uploadDocAdvocate, setUploadDocAdvocate] = useState(false)
  const [advocateDocName, setAdvocateDocName] = useState('')
  const advocateFileRef = useRef()

  const [renameDocTarget, setRenameDocTarget] = useState(null)

  const [showUploadEvidence, setShowUploadEvidence] = useState(false)
  const [evidenceCategory, setEvidenceCategory] = useState('')
  const [evidenceTargetId, setEvidenceTargetId] = useState(null)
  const [evidenceName, setEvidenceName] = useState('')
  const evidenceFileRef = useRef()

  const [toasts, setToasts] = useState([])

  const toastSeq = useRef(0)

  const addToast = useCallback((msg, type = 'success') => {
    const id = ++toastSeq.current
    haptic(type === 'error' ? 'error' : 'success')

    setToasts(t =>
      t.some(x => x.msg === msg && x.type === type)
        ? t
        : [...t, { id, msg, type }]
    )

    setTimeout(() => {
      setToasts(t => t.map(x => (x.id === id ? { ...x, leaving: true } : x)))
    }, 2700)
    setTimeout(() => {
      setToasts(t => t.filter(x => x.id !== id))
    }, 3000)
  }, [])

  useEffect(() => {
    if (!loggedIn || !currentUser?.id || isAdmin) {
      resetCourtPreferences()
      return
    }
    loadCourtPreferences(true).catch(() => {})
  }, [loggedIn, currentUser?.id, isAdmin])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-loading', Boolean(loggedIn && !isAdmin && !dataLoaded))
  }, [loggedIn, isAdmin, dataLoaded])

  useEffect(() => {
    if (loggedIn && currentUser?.id && !isAdmin && dataLoaded) loadCourtPreferences(true).catch(() => {})
  }, [cases.length])

  const lastLocalChange = useRef(0)
  const applyingRefresh = useRef(false)
  useEffect(() => {
    if (!applyingRefresh.current) lastLocalChange.current = Date.now()
  }, [cases, clients, todos, taskCategories, advocateDocs])

  useEffect(() => {
    if (!loggedIn) {
      return
    }

    loadCourts().catch(() => {})

    if (!currentUser) {
      const cached = localStorage.getItem('internyay_user')

      if (cached) {
        try {
          setCurrentUser(JSON.parse(cached))
        } catch {}
      }

      authApi
        .me()
        .then(me => {
          if (me) {
            setCurrentUser(me)
            localStorage.setItem('internyay_user', JSON.stringify(me))
            syncActiveAccount(me)
          }
        })
        .catch(() => {})
    }

    async function loadAll(list) {
      const size = 200
      const all = []
      for (let page = 0; page < 100; page++) {
        const res = await list({ page, size })
        if (Array.isArray(res)) return res
        const batch = res?.content || []
        all.push(...batch)
        if (res?.last || batch.length === 0 || page + 1 >= (res?.totalPages ?? 1)) break
      }
      return all
    }

    async function loadData() {
      try {
        const [
          casesRes,
          clientsRes,
          tasksRes,
          categoriesRes
        ] = await Promise.all([
          loadAll(casesApi.list)
            .catch(e => {
              console.error('Could not load cases', e)
              addToast('Could not load your cases. Please refresh the page.', 'error')
              return []
            }),

          loadAll(clientsApi.list)
            .catch(() => []),

          tasksApi
            .list({ size: 1000 })
            .catch(() => []),

          taskCategoriesApi
            .list()
            .catch(() => [])
        ])

        setCases(
          Array.isArray(casesRes)
            ? casesRes
            : casesRes?.content || []
        )

        const clientList = Array.isArray(clientsRes)
          ? clientsRes
          : clientsRes?.content || []

        let allDocs = []
        try {
          allDocs = await documentsApi.list()
        } catch {
          allDocs = []
        }

        setClients(
          clientList.map(cl => ({
            ...cl,
            documents: (Array.isArray(allDocs) ? allDocs : [])
              .filter(d => d.clientId === cl.id)
          }))
        )

        setAdvocateDocs(
          (Array.isArray(allDocs) ? allDocs : [])
            .filter(d => !d.caseId && !d.clientId)
        )

        setTodos(
          Array.isArray(tasksRes)
            ? tasksRes
            : tasksRes?.content || []
        )
        setTaskCategories(Array.isArray(categoriesRes) ? categoriesRes : [])

        await fetchHolidays()

        await fetchNoHearingDates()
        await fetchHearingLimits()

        await fetchHearingRecords()
      } catch (e) {
        console.error(e)

        addToast(
          'Failed to load data',
          'error'
        )
      } finally {
        setDataLoaded(true)
      }
    }

    loadData()

    async function refreshQuietly() {
      const startedAt = Date.now()
      loadOptions().catch(() => {})

      const [casesRes, clientsRes, tasksRes, categoriesRes, allDocs, holidayList, noHearingList, hearingRes, me, limitsRes] = await Promise.all([
        loadAll(casesApi.list).catch(() => null),
        loadAll(clientsApi.list).catch(() => null),
        tasksApi.list({ size: 1000 }).catch(() => null),
        taskCategoriesApi.list().catch(() => null),
        documentsApi.list().catch(() => null),
        holidaysApi.list().catch(() => null),
        noHearingDatesApi.list().catch(() => null),
        loadAllHearings().catch(() => null),
        authApi.me().catch(() => null),
        hearingLimitsApi.get().catch(() => null),
      ])

      if (Array.isArray(holidayList)) setHolidays(holidayList)
      if (Array.isArray(noHearingList)) applyNoHearingList(noHearingList)
      if (limitsRes) applyHearingLimits(limitsRes)
      if (hearingRes) { setHearingRecords(hearingRes); setHearingsVersion(v => v + 1) }
      fetchMiscHearingData(true).catch(() => {})
      if (me) {
        setCurrentUser(prev => {
          if (!prev) return prev
          if (Object.keys(me).every(k => JSON.stringify(prev[k]) === JSON.stringify(me[k]))) return prev
          const next = { ...prev, ...me }
          localStorage.setItem('internyay_user', JSON.stringify(next))
          return next
        })
      }

      if (lastLocalChange.current > startedAt) return
      applyingRefresh.current = true
      try {
        const docs = Array.isArray(allDocs) ? allDocs : null

        if (casesRes) {
          const fresh = Array.isArray(casesRes) ? casesRes : casesRes?.content || []
          setCases(prev => {
            const old = new Map(prev.map(c => [c.id, c]))
            return fresh.map(c => (c.documents == null && old.get(c.id)?.documents
              ? { ...c, documents: old.get(c.id).documents }
              : c))
          })
          setSelectedCase(prev => {
            if (!prev) return prev
            const now = fresh.find(c => c.id === prev.id)
            return now ? { ...prev, ...now, documents: now.documents ?? prev.documents } : prev
          })
        }

        if (clientsRes) {
          const list = Array.isArray(clientsRes) ? clientsRes : clientsRes?.content || []
          setClients(prev => {
            const old = new Map(prev.map(c => [c.id, c]))
            return list.map(cl => ({
              ...cl,
              documents: docs ? docs.filter(d => d.clientId === cl.id) : (old.get(cl.id)?.documents || []),
            }))
          })
        }
        if (docs) setAdvocateDocs(docs.filter(d => !d.caseId && !d.clientId))
        if (tasksRes) setTodos(Array.isArray(tasksRes) ? tasksRes : tasksRes?.content || [])
        if (Array.isArray(categoriesRes)) setTaskCategories(categoriesRes)
      } finally {
        setTimeout(() => { applyingRefresh.current = false }, 200)
      }
    }
    const stopLive = onLiveRefresh(() => { refreshQuietly().catch(() => {}) })
    return stopLive
  }, [loggedIn])

  function wrongSignInPage(res) {
    if (isAdminRoute || String(res.user?.role || '').toUpperCase() === 'ADMIN') return ''
    const corporate = !!res.user?.corporateAccount
    if (isCorporateRoute && !corporate) return 'This is not a corporate account. Use the Advocate / Associate sign in instead.'
    if (!isCorporateRoute && corporate) return 'This is a corporate account. Please sign in on the Corporate sign-in page.'
    return ''
  }

  async function handleLogin() {
    setAuthError('')

    try {
      const res = await authApi.login(
        { ...loginForm, accountType: isAdminRoute ? 'ADMIN' : isCorporateRoute ? 'ADVOCATE' : loginType }
      )

      const role =
        String(res.user?.role || '').toUpperCase()

      if (isAdminRoute && role !== 'ADMIN') {
        setAuthError(
          'This account does not have administrator access'
        )
        return
      }

      const wrongPage = wrongSignInPage(res)
      if (wrongPage) {
        setAuthError(wrongPage)
        return
      }

      setLoginForm({ email: '', password: '' })

      startSession(res)
    } catch (e) {
      setAuthError(
        getErrorMessage(e, 'Login failed')
      )
    }
  }

  function startSession(res, { askPlan = false } = {}) {
    const role =
      String(res.user?.role || '').toUpperCase()

    localStorage.setItem(
      'internyay_token',
      res.token
    )

    localStorage.setItem(
      'internyay_user',
      JSON.stringify(res.user || {})
    )

    rememberAccount(res.token, res.user)

    setCurrentUser(res.user)
    setPlanPromptOpen(askPlan && role !== 'ADMIN' && role !== 'ASSOCIATE')
    setCourtPromptOpen(askPlan && role !== 'ADMIN')
    setLoggedIn(true)
    setJustSignedOut(false)
    setLoginForm({ email: '', password: '' })

    if (res.reactivated) {
      addToast('Welcome back — your account has been reactivated')
    }
  }

  async function handleGoogleLogin(idToken) {
    setAuthError('')

    if (isAdminRoute) return

    try {
      const res = await authApi.googleLogin({ idToken, accountType: isCorporateRoute ? 'ADVOCATE' : loginType })
      const wrongPage = wrongSignInPage(res)
      if (wrongPage) {
        setAuthError(wrongPage)
        return
      }
      startSession(res)
    } catch (e) {
      setAuthError(getErrorMessage(e, 'Google sign-in failed'))
    }
  }

  const [googlePending, setGooglePending] = useState(null)

  function googleIdentityFrom(idToken) {
    try {
      const b64 = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
      const json = decodeURIComponent(
        atob(b64).split('').map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
      )
      const payload = JSON.parse(json)
      return { name: payload.name || '', email: payload.email || '' }
    } catch {
      return { name: '', email: '' }
    }
  }

  function cancelGooglePending() {
    setGooglePending(null)
    setAuthError('')
  }

  function completeGoogleSignup({ phone, code }) {
    if (!googlePending) return Promise.resolve()

    const trimmedPhone = String(phone || '').trim()
    const phoneProblem = indianPhoneError(trimmedPhone, { required: true, label: 'mobile number' })
    if (phoneProblem) {
      setAuthError(phoneProblem)
      return Promise.resolve()
    }

    const registeringAssociate = regForm.accountType === 'ASSOCIATE'
    const trimmedCode = String(code || '').trim()
    if (registeringAssociate && !trimmedCode) {
      setAuthError("Enter the advocate code from your advocate's Profile page")
      return Promise.resolve()
    }

    setRegForm(f => ({ ...f, phone: trimmedPhone, ...(registeringAssociate ? { advocateCode: trimmedCode } : {}) }))
    return handleGoogleRegister(googlePending.idToken, { phone: trimmedPhone, code: trimmedCode })
  }

  async function handleGoogleRegister(idToken, extra = {}) {
    setAuthError('')

    const registeringAssociate = regForm.accountType === 'ASSOCIATE'

    const typedPhone = String(extra.phone ?? regForm.phone ?? '').trim()
    const phone = indianPhoneError(typedPhone, { required: true }) ? '' : typedPhone

    try {
      const res = await authApi.googleRegister({
        idToken,
        accountType: regForm.accountType,
        ...(phone ? { phone } : {}),
        ...(registeringAssociate
          ? { advocateCode: typeof extra.code === 'string' ? extra.code : regForm.advocateCode }
          : {})
      })

      setGooglePending(null)

      if (res.existingAccount) {
        startSession(res)
        addToast('You already have an account — signed you in')
      } else {
        const registeringCorporate = regForm.accountType === 'CORPORATE'
        startSession(res, { askPlan: !registeringAssociate && !registeringCorporate })
        addToast('Account created — welcome to InterNyay')
        if (registeringCorporate) requestCorporatePlan()
      }
    } catch (e) {
      const message = getErrorMessage(e, '')

      const needsPhone = /phone number is required/i.test(message)
      const needsCode  = registeringAssociate && /advocate code is required/i.test(message)

      if (needsPhone || needsCode) {
        setGooglePending({ idToken, ...googleIdentityFrom(idToken) })
        return
      }

      setAuthError(getErrorMessage(e, 'Google sign-up failed'))
    }
  }

  function requestCorporatePlan() {
    contactApi.send({
      category: CONTACT_CATEGORY_PLANS,
      subject: 'Corporate plan request at sign-up',
      message: 'I just registered as a corporate account and would like the Corporate plan. Please let me know the next steps.',
    }).then(() => addToast('Corporate plan request sent — the InterNyay team will get back to you'))
      .catch(() => addToast('Could not send the Corporate plan request — you can try again from My Plan', 'error'))
  }

  async function handleSendOtp() {
    setAuthError('')

    const email = String(regForm.email || '').trim()
    const regEmailErr = emailError(email, { required: true })
    if (regEmailErr) {
      setAuthError(regEmailErr)
      return
    }

    setOtpSending(true)

    try {
      await authApi.sendOtp({ email, name: regForm.name })

      setOtpSent(true)
      setOtpCode('')
      setOtpResendInSec(45)
      addToast('Verification code sent to your email')
    } catch (e) {
      setAuthError(getErrorMessage(e, 'Could not send the verification code'))
    } finally {
      setOtpSending(false)
    }
  }

  async function handleVerifyOtp() {
    setAuthError('')

    const email = String(regForm.email || '').trim()
    const code = String(otpCode || '').trim()

    if (!/^\d{6}$/.test(code)) {
      setAuthError('Enter the 6-digit code from your email')
      return
    }

    setOtpVerifying(true)

    try {
      await authApi.verifyOtp({ email, otp: code })

      setOtpVerifiedEmail(email)
      addToast('Email verified')
    } catch (e) {
      setAuthError(getErrorMessage(e, 'Incorrect code'))
    } finally {
      setOtpVerifying(false)
    }
  }

  async function handleRegister() {
    setAuthError('')

    const email = String(regForm.email || '').trim()

    if (!String(regForm.name || '').trim()) {
      setAuthError('Full name is required')
      return
    }

    if (!email || email !== otpVerifiedEmail) {
      setAuthError('Please verify your email with the code we sent before creating your account')
      return
    }

    const regPasswordProblem = passwordProblem(regForm.password, email)
    if (regPasswordProblem) {
      setAuthError(regPasswordProblem)
      return
    }

    if (regForm.password !== regForm.confirmPassword) {
      setAuthError('Passwords do not match')
      return
    }

    const phoneError = indianPhoneError(regForm.phone, { required: true, label: 'mobile number' })
    if (phoneError) {
      setAuthError(phoneError)
      return
    }

    const registeringAssociate = regForm.accountType === 'ASSOCIATE'
    const registeringCorporate = regForm.accountType === 'CORPORATE'

    if (registeringAssociate && !String(regForm.advocateCode || '').trim()) {
      setAuthError("Enter the advocate code from your advocate's Profile page")
      return
    }

    try {
      const res = await authApi.register({
        ...regForm,
        ...(registeringAssociate ? { specialization: '' } : { advocateCode: '' })
      })

      resetAuthForms()

      startSession(res, { askPlan: !registeringAssociate && !registeringCorporate })

      addToast('Account created — welcome to InterNyay')
      if (registeringCorporate) requestCorporatePlan()
    } catch (e) {
      setAuthError(
        getErrorMessage(e, 'Registration failed')
      )
    }
  }

  useEffect(() => {
    function onStorage(e) {
      if (e.key === 'internyay_token' && e.newValue !== e.oldValue) window.location.reload()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  function switchAccount(id) {
    if (currentUser) syncActiveAccount(currentUser)
    if (!activateAccount(id)) {
      addToast('That account is no longer signed in. Please sign in again.', 'error')
      return
    }
    window.location.assign('/')
  }

  function addAccount() {
    if (currentUser) syncActiveAccount(currentUser)
    localStorage.removeItem('internyay_token')
    localStorage.removeItem('internyay_user')
    window.location.assign('/login')
  }

  function resetAuthForms() {
    setLoginForm({ email: '', password: '' })
    setRegForm(EMPTY_REG_FORM)
    setOtpSent(false)
    setOtpCode('')
    setOtpVerifiedEmail('')
    setOtpResendInSec(0)
    setForgotForm(EMPTY_FORGOT_FORM)
    setForgotOtpSent(false)
    setForgotResendInSec(0)
    setAuthError('')
  }

  function handleLogout() {
    resetAuthForms()

    resetCourts()
    resetCourtPreferences()
    clearSessionState()
    clearSavedResults()
    clearImported()

    authApi.logout()

    forgetAccountByToken(localStorage.getItem('internyay_token'))

    if (!isAdminRoute && !isAdmin) {
      const remaining = getAccounts()
      const next = remaining[remaining.length - 1]
      if (next && activateAccount(next.id)) {
        window.location.assign('/')
        return
      }
    }

    localStorage.removeItem(
      'internyay_token'
    )

    localStorage.removeItem(
      'internyay_user'
    )

    document.documentElement.classList.remove('has-session')

    setLoggedIn(false)
    setCurrentUser(null)
    setPlanPromptOpen(false)
    setCourtPromptOpen(false)
    setJustSignedOut(true)
    setPendingDetail(null)
    setDataLoaded(false)
    setSelectedCase(null)
    setSelectedClient(null)

    setCases([])
    setClients([])
    setTodos([])
    setTaskCategories([])
    setHolidays([])
    setNoHearingDates(new Set())
    setNoHearingReasons(new Map())
    setHearingLimits({ defaultLimit: null, overrides: {} })
    setNextHearingCaseId(null)
    setExpandedHearingCaseId(null)
    setHearingRecords([])
    setMonthHearings([])
    setMiscHearingCounts(new Map())
    setMiscHearingCaseIdsByDate(new Map())
    setTransactionCaseId(null)
    setTransactionsUnlocked(false)
  }

  function startForgotPassword() {
    setForgotForm({
      email: loggedIn ? (currentUser?.email || '') : '',
      accountType: isAssociate ? 'ASSOCIATE' : 'ADVOCATE',
      otp: '',
      newPassword: '',
      confirmPassword: ''
    })
    setForgotOtpSent(false)
    setForgotResendInSec(0)
    setAuthError('')

    if (loggedIn) {
      setIsResettingPassword(true)
    } else {
      setAuthPage('forgot')
    }
  }

  function cancelForgotPassword() {
    setIsResettingPassword(false)
    if (!loggedIn) setAuthPage('login')
    setAuthError('')
    setForgotForm(EMPTY_FORGOT_FORM)
    setForgotOtpSent(false)
    setForgotResendInSec(0)
  }

  async function handleSendForgotOtp() {
    setAuthError('')

    const email = String(forgotForm.email || '').trim()
    const forgotEmailErr = emailError(email, { required: true })
    if (forgotEmailErr) {
      setAuthError(forgotEmailErr)
      return
    }

    setForgotSending(true)

    try {
      await authApi.forgotPasswordSendOtp({ email, accountType: forgotForm.accountType })

      setForgotOtpSent(true)
      setForgotResendInSec(45)
      addToast('If that account exists, a verification code has been sent')
    } catch (e) {
      setAuthError(getErrorMessage(e, 'Could not send the verification code'))
    } finally {
      setForgotSending(false)
    }
  }

  async function handleResetForgottenPassword() {
    setAuthError('')

    const code = String(forgotForm.otp || '').trim()
    if (!/^\d{6}$/.test(code)) {
      setAuthError('Enter the 6-digit code from your email')
      return
    }

    const forgotPasswordProblem = passwordProblem(forgotForm.newPassword, forgotForm.email)
    if (forgotPasswordProblem) {
      setAuthError(forgotPasswordProblem)
      return
    }

    if (forgotForm.newPassword !== forgotForm.confirmPassword) {
      setAuthError('Passwords do not match')
      return
    }

    setForgotResetting(true)

    try {
      await authApi.forgotPasswordReset({
        email: String(forgotForm.email || '').trim(),
        accountType: forgotForm.accountType,
        otp: code,
        newPassword: forgotForm.newPassword,
        confirmPassword: forgotForm.confirmPassword,
      })

      addToast(loggedIn ? 'Password updated successfully' : 'Password updated — please sign in')

      if (loggedIn && currentUser && currentUser.passwordSet === false) {
        updateCurrentUser({ passwordSet: true })
      }

      cancelForgotPassword()
    } catch (e) {
      setAuthError(getErrorMessage(e, 'Could not reset password'))
    } finally {
      setForgotResetting(false)
    }
  }

  function startChangeEmail() {
    setEmailChangeForm({ newEmail: '', password: '', otp: '' })
    setEmailChangeOtpSent(false)
    setEmailChangeResendInSec(0)
    setAuthError('')
    setIsChangingEmail(true)
  }

  function cancelChangeEmail() {
    setIsChangingEmail(false)
    setAuthError('')
    setEmailChangeForm({ newEmail: '', password: '', otp: '' })
    setEmailChangeOtpSent(false)
    setEmailChangeResendInSec(0)
  }

  async function handleSendEmailChangeOtp() {
    setAuthError('')

    const newEmail = String(emailChangeForm.newEmail || '').trim().toLowerCase()
    const newEmailErr = emailError(newEmail, { required: true })
    if (newEmailErr) {
      setAuthError(newEmailErr)
      return
    }

    if (newEmail === String(currentUser?.email || '').toLowerCase()) {
      setAuthError("That's already the email on this account")
      return
    }

    if (!emailChangeForm.password) {
      setAuthError('Enter your current password to confirm it\u2019s you')
      return
    }

    setEmailChangeSending(true)

    try {
      await authApi.requestEmailChange({ newEmail, password: emailChangeForm.password })

      setEmailChangeForm(f => ({ ...f, newEmail }))
      setEmailChangeOtpSent(true)
      setEmailChangeResendInSec(45)
      addToast(`Verification code sent to ${newEmail}`)
    } catch (e) {
      setAuthError(getErrorMessage(e, 'Could not send the verification code'))
    } finally {
      setEmailChangeSending(false)
    }
  }

  async function handleConfirmEmailChange() {
    setAuthError('')

    const code = String(emailChangeForm.otp || '').trim()
    if (!/^\d{6}$/.test(code)) {
      setAuthError('Enter the 6-digit code from your email')
      return
    }

    setEmailChangeConfirming(true)

    try {
      const updated = await authApi.confirmEmailChange({ otp: code })

      updateCurrentUser(updated)

      addToast('Email address updated successfully')
      cancelChangeEmail()
    } catch (e) {
      setAuthError(getErrorMessage(e, 'Could not confirm the code'))
    } finally {
      setEmailChangeConfirming(false)
    }
  }

  function startEditProfile() {
    setProfileForm({
      name:           currentUser?.name           || '',
      barNo:          currentUser?.barNo          || '',
      phone:          currentUser?.phone          || '',
      specialization: currentUser?.specialization || '',
      chamber:        currentUser?.chamber        || '',
      profilePicture: currentUser?.profilePicture || ''
    })

    setIsEditingProfile(true)
  }

  function cancelEditProfile() {
    setIsEditingProfile(false)
  }

  async function handleUpdateProfile() {
    if (!profileForm.name) {
      addToast('Name is required', 'error')
      return
    }

    const phoneError = indianPhoneError(profileForm.phone)
    if (phoneError) {
      addToast(phoneError, 'error')
      return
    }

    try {
      const updated = await authApi.updateProfile(profileForm)

      updateCurrentUser(updated)

      setIsEditingProfile(false)

      addToast('Profile updated successfully')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not update your profile — please try again'), 'error')
    }
  }

  async function handleUpdateProfilePicture(dataUrl) {
    try {
      const updated = await authApi.updateProfile({ profilePicture: dataUrl || '' })

      updateCurrentUser(updated)

      addToast(dataUrl ? 'Profile photo updated' : 'Profile photo removed')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not save the profile photo — please try again'), 'error')
    }
  }

  async function handleUpdateQrCode(dataUrl) {
    try {
      const updated = await authApi.updateProfile({ qrImage: dataUrl || '' })

      updateCurrentUser(updated)

      addToast(dataUrl ? 'UPI QR code updated' : 'UPI QR code removed')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not save the QR code — please try again'), 'error')
    }
  }

  async function handleUpdateUpiId(upiId) {
    try {
      const updated = await authApi.updateProfile({ upiId: upiId || '' })

      updateCurrentUser(updated)

      addToast(upiId ? 'UPI ID updated' : 'UPI ID removed')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not save the UPI ID — please try again'), 'error')
    }
  }

  function startChangePassword() {
    setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' })
    setIsChangingPassword(true)
  }

  function cancelChangePassword() {
    setIsChangingPassword(false)
    setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' })
  }

  async function handleChangePassword() {
    if (!passwordForm.oldPassword) {
      addToast('Enter your current password', 'error')
      return
    }

    const newPasswordProblem = passwordProblem(passwordForm.newPassword, currentUser?.email)
    if (newPasswordProblem) {
      addToast(newPasswordProblem, 'error')
      return
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      addToast('Passwords do not match', 'error')
      return
    }

    try {
      await authApi.updateProfile({
        password: passwordForm.newPassword,
        oldPassword: passwordForm.oldPassword,
      })

      setIsChangingPassword(false)
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' })

      addToast('Password updated successfully')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not update password'), 'error')
    }
  }

  async function handleSetPassword() {
    const newPasswordProblem = passwordProblem(passwordForm.newPassword, currentUser?.email)
    if (newPasswordProblem) {
      addToast(newPasswordProblem, 'error')
      return
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      addToast('Passwords do not match', 'error')
      return
    }

    try {
      const updated = await authApi.setPassword({
        password: passwordForm.newPassword,
        confirmPassword: passwordForm.confirmPassword,
      })

      updateCurrentUser({ ...updated, passwordSet: true })

      setIsChangingPassword(false)
      setPasswordForm({ oldPassword: '', newPassword: '', confirmPassword: '' })

      addToast('Password set successfully')
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not set password'), 'error')
    }
  }

  async function handleDeactivateAccount(password) {
    await authApi.deactivateAccount(password)
    handleLogout()
    addToast('Account deactivated — sign in again to reactivate it')
  }

  async function handleDeleteAccount(password) {
    await authApi.deleteAccount(password)
    handleLogout()
    addToast('Your account has been permanently deleted')
  }

  function selectClient(client) {
    const detected = newCaseForm.addMode === 'CNR' && caseClients.length === 0
      ? detectSide(newCaseForm.cnrDetail, courtNameOf(newCaseForm.cnrDetail, client) || client.name)
      : null
    const side = detected || newCaseForm.clientSide
    if (detected && detected !== newCaseForm.clientSide) changeClientSide(detected)

    setCaseClients(prev =>
      prev.some(c => Number(c.id) === Number(client.id)) ? prev : [...prev, client]
    )

    if (newCaseForm.addMode === 'CNR') {
      const courtName = courtNameOf(newCaseForm.cnrDetail, client)
      setNewCaseForm(f => {
        const gone = f.nonClients.find(n => sameName(n.name, client.name) || (courtName && sameName(n.name, courtName)))
        const keepName = courtName && courtName.trim().toLowerCase() !== String(client.name || '').trim().toLowerCase()
        const names = keepName ? { ...(f.clientCaseNames || {}), [client.id]: courtName } : f.clientCaseNames
        if (!gone) return keepName ? { ...f, clientCaseNames: names } : f
        return {
          ...f,
          clientCaseNames: names,
          nonClients: f.nonClients.filter(n => n !== gone),
        }
      })
    }

    setCaseClientSubTypes(prev =>
      prev[client.id]
        ? prev
        : { ...prev, [client.id]: sideSubType(side, newCaseForm.caseNature) }
    )
  }

  function removeCaseClient(id) {
    setCaseClients(prev => prev.filter(c => Number(c.id) !== Number(id)))
    setCaseClientSubTypes(prev => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setNewCaseForm(f => {
      const { [id]: _name, ...names } = f.clientCaseNames || {}
      const next = { ...f, clientCaseNames: names }
      if (!f.markedParties?.[id]) return next
      const { [id]: _gone, ...rest } = f.markedParties
      return { ...next, markedParties: rest }
    })
  }

  function unmarkCaseClient(id) {
    const party = newCaseForm.markedParties?.[id]
    if (!party) return
    setCaseClients(prev => prev.filter(c => Number(c.id) !== Number(id)))
    setCaseClientSubTypes(prev => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setNewCaseForm(f => {
      const { [id]: _gone, ...rest } = f.markedParties || {}
      const { fromSide: _side, ...back } = party
      return { ...f, markedParties: rest, nonClients: [...f.nonClients, { ...back, subType: sideSubType(f.clientSide, f.caseNature) }] }
    })
  }

  function remapClientSubTypes(side, nature) {
    setCaseClientSubTypes(prev =>
      Object.fromEntries(caseClients.map(cl => {
        const current = prev[cl.id] || ''
        return [cl.id, !current || AUTO_SUBTYPES.includes(current) ? sideSubType(side, nature) : current]
      }))
    )

    setNewCaseForm(f => ({
      ...f,
      nonClients: f.nonClients.map(n =>
        !n.subType || AUTO_SUBTYPES.includes(n.subType) ? { ...n, subType: sideSubType(side, nature) } : n
      ),
    }))
  }

  function changeClientSide(side) {
    if (side === newCaseForm.clientSide) return
    const subTypeFor = own => (!own || AUTO_SUBTYPES.includes(own) ? sideSubType(side, newCaseForm.caseNature) : own)
    const swap = form => swapOurSide(form, caseClients, caseClientSubTypes, subTypeFor)
    const { clients, clientSubTypes, leftNames } = swap(newCaseForm)

    setCaseClients(clients)
    setCaseClientSubTypes(clientSubTypes)
    setNewCaseForm(f => ({ ...f, ...swap(f).form, clientSide: side }))

    if (leftNames.length > 0) {
      addToast(`${leftNames.join(', ')} stayed on the same side, now as ${leftNames.length > 1 ? 'opposite parties' : 'an opposite party'}`)
    }
  }

  function resetCaseModal() {
    setNewCaseForm({ ...EMPTY_CASE_FORM })

    setEditingCaseId(null)
    setCaseClients([])
    setCaseClientSubTypes({})
  }

  function openAddCase(cnr = '') {
    resetCaseModal()
    setSelectedCase(null)
    setScanCnr(cnr)
    setShowAddCase(true)
  }

  function openAddFetchedCase(detail, token) {
    openAddCase()
    setFetchedCnr({ detail, token })
  }

  function openAddCaseForClient(client) {
    resetCaseModal()
    setSelectedCase(null)
    setScanCnr('')
    setCaseClients([client])
    setCaseClientSubTypes({ [client.id]: sideSubType(EMPTY_CASE_FORM.clientSide, EMPTY_CASE_FORM.caseNature) })
    setShowAddCase(true)
  }

  function openEditCase(c) {
    const findClient = (id, fallback) =>
      clients.find(cl => Number(cl.id) === Number(id)) || fallback

    const primary = c.clientId == null ? null : findClient(c.clientId, {
      id: c.clientId, name: c.clientName || 'Client', email: ''
    })
    const additional = (c.additionalClients || []).map(x => findClient(x.id, x))
    const caseClientList = [primary, ...additional].filter(Boolean)

    const { court, district } = splitCaseCourt(c)

    const fileNoOrigin =
      c.fileSeq != null ? 'auto'
        : hasCorporatePanelClient(caseClientList) ? 'panel'
          : (c.fileNo || '').trim() ? 'legacy'
            : 'new'

    const roles = c.clientSubTypes || {}
    const clientSide =
      c.clientSide ||
      sideOfSubType(roles[c.clientId] || roles[String(c.clientId)]) ||
      SIDE_COMPLAINANT

    const formOpponents = (c.opponents?.length ? c.opponents : [{ name: guessOpposingParty(c.title, clientSide) }])
      .filter(o => (o.name || '').trim())
      .map(toFormParty)
    const formNonClients = nonClientsOf(c).map(toFormParty)

    const composedTitle = composeCaseTitle({
      clientSide,
      ourNames: caseClientList.map(x => x.name).concat(formNonClients.map(n => n.name)),
      opposingNames: formOpponents.map(o => o.name),
      withState: isPoliceChallan(c.reliefSought),
    })
    const savedTitle = (c.title || '').trim()

    setNewCaseForm({
      title:          c.title          || '',
      titleEdited:    !!savedTitle && savedTitle !== composedTitle,
      clientCaseNames: { ...(c.clientCaseNames || {}) },
      clientSide,
      opponents: formOpponents,
      nonClients: formNonClients,
      caseNo:         c.caseNo         || '',
      fileNo:         c.fileNo         || '',
      fileSeq:        c.fileSeq        ?? null,
      fileNoOrigin,
      fileNoManual:   false,
      noFileNo:       !(c.fileNo || '').trim() && !c.fileSeq,
      exchangeFileNo: false,
      fileNoOriginal: c.fileNo         || '',
      cnrNo:          c.cnrNo          || '',
      filingDate:     c.filingDate     || '',
      caseStage: c.caseStage || '',
      actsSections: c.actsSections || '',
      registrationDate: c.registrationDate || '',
      firstHearingDate: c.firstHearingDate || '',
      decisionDate: c.decisionDate || '',
      disposalNature: c.disposalNature || '',
      court,
      district,
      courtNo:        c.courtNo        || '',
      building:       c.building       || '',
      floor:          c.floor          || '',
      caseNature:     c.caseNature     || '',
      reliefSought:   c.reliefSought   || '',
      caseType:       c.caseType       || '',
      firNo:          c.firNo          || '',
      firSection:     c.firSection     || '',
      policeStation:  c.policeStation  || '',
      chequeNo:       c.chequeNo       || '',
      chequeDate:     c.chequeDate     || '',
      memoDate:       c.memoDate       || '',
      bouncingReason: c.bouncingReason || '',
      claimAmount:    c.claimAmount    ?? '',
      noticeDate:     c.noticeDate     || '',
      status:         c.status         || 'Pending',
      description:    c.description    || '',
      feeType:        c.feeType        || 'TOTAL',
      totalFeeAmount: c.totalFeeAmount ?? '',
      totalFeeAmountDate: c.totalFeeAmountDate || '',
      totalFeePaid:   !!c.totalFeePaid,
      initialAmount:  c.initialAmount  ?? '',
      initialAmountDate: c.initialAmountDate || '',
      initialPaid:    !!c.initialPaid,
      dateWiseAmount: c.dateWiseAmount ?? '',
      hearingFees:    Array.isArray(c.hearingFees) ? c.hearingFees : [],
      stageFees:            Array.isArray(c.stageFees) ? c.stageFees : []
    })

    setEditingCaseId(c.id)
    setCaseClients(caseClientList)
    setCaseClientSubTypes({ ...(c.clientSubTypes || {}) })

    setSelectedCase(null)
    setShowAddCase(true)
  }

  function addHearingFeeRow() {
    setNewCaseForm(f => ({
      ...f,
      hearingFees: [
        ...f.hearingFees,
        { id: Date.now(), date: '', paid: false }
      ]
    }))
  }

  function updateHearingFeeRow(id, field, value) {
    setNewCaseForm(f => ({
      ...f,
      hearingFees: f.hearingFees.map(row =>
        row.id === id ? { ...row, [field]: value } : row
      )
    }))
  }

  function removeHearingFeeRow(id) {
    setNewCaseForm(f => ({
      ...f,
      hearingFees: f.hearingFees.filter(row => row.id !== id)
    }))
  }

  function openEditFee(c, { focusDate = null, readOnly = false } = {}) {
    setFeeOnlyForm({
      feeType:        c.feeType        || 'TOTAL',
      totalFeeAmount: c.totalFeeAmount ?? '',
      totalFeeAmountDate: c.totalFeeAmountDate || '',
      totalFeePaid:   !!c.totalFeePaid,
      initialAmount:  c.initialAmount  ?? '',
      initialAmountDate: c.initialAmountDate || '',
      initialPaid:    !!c.initialPaid,
      dateWiseAmount: c.dateWiseAmount ?? '',
      hearingFees:    Array.isArray(c.hearingFees) ? c.hearingFees : [],
      stageFees:            Array.isArray(c.stageFees) ? c.stageFees : []
    })

    setFeeOnlyFocusDate(focusDate)
    setFeeOnlyReadOnly(readOnly)
    setFeeOnlyCaseId(c.id)
  }

  function closeFeeOnly() {
    setFeeOnlyCaseId(null)
    setFeeOnlyForm({ ...EMPTY_FEE_FORM })
    setFeeOnlyFocusDate(null)
    setFeeOnlyReadOnly(false)
  }

  function addFeeOnlyHearingRow() {
    setFeeOnlyForm(f => ({
      ...f,
      hearingFees: [
        ...f.hearingFees,
        { id: Date.now(), date: '', paid: false }
      ]
    }))
  }

  function updateFeeOnlyHearingRow(id, field, value) {
    setFeeOnlyForm(f => ({
      ...f,
      hearingFees: f.hearingFees.map(row =>
        row.id === id ? { ...row, [field]: value } : row
      )
    }))
  }

  function removeFeeOnlyHearingRow(id) {
    setFeeOnlyForm(f => ({
      ...f,
      hearingFees: f.hearingFees.filter(row => row.id !== id)
    }))
  }

  async function handleSaveFeeOnly() {
    if (!feeOnlyCaseId || feeOnlyReadOnly) {
      return
    }

    const { additionalFees: _dropped, ...feeOnlyFields } = feeOnlyForm

    await handleUpdateCase(feeOnlyCaseId, {
      ...feeOnlyFields,
      stageFees: cleanStageFees(feeOnlyForm.stageFees),
      hearingFees: cleanHearingFees(feeOnlyForm.hearingFees)
    })

    closeFeeOnly()
  }

  function caseFormError() {
    const optional = (!editingCaseId && newCaseForm.addMode === 'CNR')
      || (!!editingCaseId && cases.find(c => c.id === editingCaseId)?.clientId == null)

    if (!caseClientId && !optional) {
      return 'Please select the client for this case'
    }

    if (newCaseForm.opponents.length === 0 && !optional) {
      const [first, second] = PARTY_SIDES
      return `Please enter the ${(newCaseForm.clientSide === SIDE_ACCUSED ? first : second).label}`
    }

    const partyPhones = [
      ...newCaseForm.opponents.map(p => ['Opposite party', p]),
      ...newCaseForm.nonClients.map(p => ['Non-client', p]),
    ]
    for (const [who, p] of partyPhones) {
      const phoneProblem = indianPhoneError(p.phone, { label: `${p.name}'s phone number` })
      if (phoneProblem) return `${who}: ${phoneProblem}`
    }

    if (!newCaseForm.caseNo && !isJuvenileBoard(newCaseForm.court)) {
      return 'Please fill all required fields'
    }

    if (!isJuvenileBoard(newCaseForm.court)
      && !/^[A-Z0-9]{16}$/.test(cleanCnr(newCaseForm.cnrNo))) {
      return 'Enter the 16-character CNR number'
    }

    if (!newCaseForm.court) {
      return 'Please select a court'
    }

    if (!isHighCourt(newCaseForm.court) && !newCaseForm.district) {
      return 'Please select a district'
    }

    return null
  }

  function buildCasePayload() {
    const payload = {
      ...newCaseForm,

      title: newCaseForm.titleEdited && (newCaseForm.title || '').trim()
        ? newCaseForm.title.trim()
        : (!editingCaseId && newCaseForm.addMode === 'CNR' && cnrCaseTitle(newCaseForm.cnrDetail)) || composeCaseTitle({
          clientSide: newCaseForm.clientSide,
          ourNames: [...caseClients.map(c => c.name), ...newCaseForm.nonClients.map(n => n.name)],
          opposingNames: newCaseForm.opponents.map(o => o.name),
          withState: isPoliceChallan(newCaseForm.reliefSought)
        }),

      opponents: newCaseForm.opponents.map(toRequestParty),
      nonClients: newCaseForm.nonClients.map(toRequestParty),
      markedParties: undefined,

      clientId: caseClientId,
      additionalClientIds: caseClients.slice(1).map(c => c.id),

      clientSubTypes: Object.fromEntries(
        caseClients.map(c => [c.id, caseClientSubTypes[c.id] || ''])
      )
    }

    delete payload.titleEdited
    delete payload.cnrDetail

    if (isJuvenileBoard(newCaseForm.court)) {
      payload.cnrNo = ''
      payload.caseNo = (newCaseForm.caseNo || '').trim()
      payload.addMode = 'MANUAL'
    }
    if (payload.addMode !== 'CNR') delete payload.lookupToken

    if (editingCaseId) {
      delete payload.addMode
      delete payload.lookupToken
      delete payload.nextHearing
    }

    payload.hearingFees = cleanHearingFees(newCaseForm.hearingFees)
    payload.stageFees = cleanStageFees(newCaseForm.stageFees)
    delete payload.additionalFees

    const typedFileNo = (newCaseForm.fileNo || '').trim()
    if (hasCorporatePanelClient(caseClients)) {
      payload.fileSeq = null
    } else if (newCaseForm.noFileNo && !typedFileNo) {
      payload.fileNo = ''
      payload.fileSeq = null
      payload.noFileNumber = true
    } else if (newCaseForm.fileNoManual && typedFileNo && ['new', 'auto', 'legacy', 'panel'].includes(newCaseForm.fileNoOrigin)) {
      payload.fileNo = typedFileNo
      payload.fileSeq = /^[1-9]\d{0,8}$/.test(typedFileNo) ? Number(typedFileNo) : null
      if (newCaseForm.exchangeFileNo && payload.fileSeq != null) payload.exchangeFileNo = true
    } else {
      if (newCaseForm.fileNoOrigin === 'new') payload.fileNo = ''
      payload.fileSeq = newCaseForm.fileSeq ?? null
    }
    delete payload.fileNoOrigin
    delete payload.fileNoManual
    delete payload.noFileNo
    if (!payload.exchangeFileNo) delete payload.exchangeFileNo
    delete payload.fileNoOriginal

    if (!isPoliceChallan(newCaseForm.reliefSought)) {
      payload.firNo = ''
      payload.firSection = ''
      payload.policeStation = ''
    }

    if (!isNiAct138Complaint(newCaseForm.caseType)) {
      payload.chequeNo = ''
      payload.chequeDate = ''
      payload.memoDate = ''
      payload.bouncingReason = ''
      payload.claimAmount = ''
      payload.noticeDate = ''
    }

    if (caseClients.length > 0) {
      const panel = hasCorporatePanelClient(caseClients)
      if (panel) payload.feeType = 'STAGEWISE'
      else if (payload.feeType === 'STAGEWISE') payload.feeType = 'TOTAL'
    }

    if (isAssociate) {
      ;['feeType', 'totalFeeAmount', 'totalFeePaid',
        'initialAmount', 'initialPaid', 'dateWiseAmount', 'hearingFees',
        'stageFees']
        .forEach(k => { delete payload[k] })
    }

    return payload
  }

  async function handleAddCase() {
    const formError = caseFormError()

    if (formError) {
      addToast(formError, 'error')
      return
    }

    try {
      const created =
        await casesApi.create({ ...buildCasePayload(), status: 'Pending' })

      if (created?.miscApplication) {
        setShowAddCase(false)
        resetCaseModal()
        addToast('Added to Misc. Applications with its own CNR. It updates from eCourts like a case')
        return
      }

      setCases(prev => [
        ...prev,
        {
          ...newCaseForm,
          ...created,
          documents:
            created.documents || []
        }
      ])

      setShowAddCase(false)

      resetCaseModal()

      if (created?.id) bumpHearings(created.id)

      addToast(
        newCaseForm.addMode === 'CNR'
          ? 'Case added with its hearing dates from eCourts'
          : 'Case added successfully'
      )
    } catch (e) {
      addToast(
        getErrorMessage(e, 'Failed to add case'),
        'error'
      )
    }
  }

  async function handleDeleteCase(id) {
    try {
      await casesApi.remove(id)

      setCases(prev =>
        prev.filter(c => c.id !== id)
      )

      if (selectedCase?.id === id) {
        setSelectedCase(null)
      }

      addToast('Case deleted')
    } catch (e) {
      if (e?.status > 0) {
        addToast(getErrorMessage(e, 'Could not delete the case'), 'error')
        return
      }

      setCases(prev =>
        prev.filter(c => c.id !== id)
      )

      if (selectedCase?.id === id) {
        setSelectedCase(null)
      }

      addToast('Case deleted locally')
    }
  }

  async function handleUpdateCase(id, updates) {
    const current = cases.find(c => c.id === id)
    if (updates?.nextHearing && updates.nextHearing !== current?.nextHearing) {
      const problem = hearingDateProblem(updates.nextHearing, ds => dayFullProblem(ds, id))
      if (problem) {
        addToast(`${problem} — pick another date`, 'error')
        return false
      }
    }

    try {
      const updated =
        await casesApi.update(
          id,
          updates
        )

      setCases(prev =>
        prev.map(c =>
          c.id === id
            ? {
                ...c,
                ...updated
              }
            : c
        )
      )

      if (updates?.nextHearing && updates.nextHearing !== current?.nextHearing) {
        bumpHearings(id)
      }

      if (updates?.status && (updates.status === WITHDRAWN_STATUS || current?.status === WITHDRAWN_STATUS)) {
        bumpHearings(id)
      }

      addToast('Case updated')
      return true
    } catch (e) {
      if (e?.status > 0) {
        addToast(getErrorMessage(e, 'Could not save the case'), 'error')
        return false
      }

      setCases(prev =>
        prev.map(c =>
          c.id === id
            ? {
                ...c,
                ...updates,
                ...(updates?.status === WITHDRAWN_STATUS && c.status !== WITHDRAWN_STATUS
                  ? { nextHearing: null, withdrawnHearing: c.nextHearing || c.withdrawnHearing || null }
                  : {}),
                ...(c.status === WITHDRAWN_STATUS && updates?.status && updates.status !== WITHDRAWN_STATUS
                    && !updates.nextHearing && !c.nextHearing && c.withdrawnHearing
                  ? { nextHearing: c.withdrawnHearing, withdrawnHearing: null }
                  : {})
              }
            : c
        )
      )

      addToast('Case saved locally')
      return true
    }
  }

  async function handleSaveCase() {
    if (editingCaseId) {
      const formError = caseFormError()

      if (formError) {
        addToast(formError, 'error')
        return
      }

      const before = cases.find(c => c.id === editingCaseId)
      const question = statusChangeQuestion(
        before, newCaseForm.status, before?.nextHearing
      )
      if (question && !(await confirmDialog({ title: 'Change case status?', message: question, confirmLabel: 'Yes, continue' }))) return

      const saved = await handleUpdateCase(editingCaseId, buildCasePayload())

      if (saved === false) return

      setShowAddCase(false)
      resetCaseModal()
    } else {
      await handleAddCase()
    }
  }

  async function refreshCaseDocuments(caseId) {
    try {
      const docs = await casesApi.getDocs(caseId)
      setCases(prev =>
        prev.map(c =>
          c.id === caseId ? { ...c, documents: Array.isArray(docs) ? docs : [] } : c
        )
      )
    } catch (e) {
      console.warn('Could not refresh the case documents:', e?.message || e)
    }
  }

  const bumpHearings = useCallback((caseId) => {
    setHearingsVersion(v => v + 1)
    fetchHearingRecords()
    if (caseId) refreshCaseDocuments(caseId)
  }, [])

  function syncCaseNextHearing(caseId, nextHearing, extra = {}) {
    const date = nextHearing || null
    const apply = c => (c && c.id === caseId
      ? { ...c, ...extra, nextHearing: date, causeListNo: null, listingDate: null }
      : c)
    setCases(prev => prev.map(apply))
    setSelectedCase(prev => apply(prev))
  }

  function syncCaseDisposal(caseId, res) {
    if (!res?.disposalNature) return
    const apply = c => (c && c.id === caseId
      ? { ...c, disposalNature: res.disposalNature, decisionDate: res.decisionDate || c.decisionDate }
      : c)
    setCases(prev => prev.map(apply))
    setSelectedCase(prev => apply(prev))
  }

  const viewedMonthKey = `${calendarViewDate.getFullYear()}-${calendarViewDate.getMonth()}`
  const selectedDayKey = formatDate(calendarDate)
  const monthKeyRef = useRef('')
  useEffect(() => {
    if (!loggedIn) return undefined
    const key = `${viewedMonthKey}|${selectedDayKey}`
    monthKeyRef.current = key
    const first = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth(), 1)
    const last  = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() + 1, 0)
    const from = formatDate(new Date(first.getFullYear(), first.getMonth(), first.getDate() - 7))
    const to   = formatDate(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 7))
    const ranges = [{ from, to }]
    if (selectedDayKey < from || selectedDayKey > to) ranges.push({ from: selectedDayKey, to: selectedDayKey })

    let timer = null
    function load(attempt) {
      Promise.all(ranges.map(r => hearingsApi.list({ from: r.from, to: r.to, size: 1000 })))
        .then(results => {
          if (monthKeyRef.current !== key) return
          const fetched = results.flatMap(res => (Array.isArray(res) ? res : res?.content || []))
          setMonthHearings(fetched)
          if (fetched.length === 0 && attempt < 3) timer = setTimeout(() => load(attempt + 1), 1500 * (attempt + 1))
        })
        .catch(e => {
          console.error('Could not load hearings for the calendar month', e)
          if (attempt < 3) timer = setTimeout(() => load(attempt + 1), 1500 * (attempt + 1))
          else if (monthKeyRef.current === key) addToast(`Could not load past hearings for the calendar: ${e?.message || 'server error'}`, 'error')
        })
    }
    load(0)
    return () => { if (timer) clearTimeout(timer) }
  }, [loggedIn, viewedMonthKey, selectedDayKey, hearingsVersion, cases.length > 0])

  function openNextHearing(c) {
    if (c?.id) setNextHearingCaseId(c.id)
  }

  function closeNextHearing() {
    setNextHearingCaseId(null)
  }

  async function handleSaveNextHearing({
    caseId, closingDate, notes = '', nextHearing,
  }) {
    try {
      const res = await casesApi.updateNextHearing(caseId, {
        closingDate,
        notes,
        nextHearing,
      })

      if (res?.nextHearing !== undefined) {
        setCases(prev =>
          prev.map(c =>
            c.id === caseId
              ? { ...c, nextHearing: res.nextHearing, causeListNo: null, listingDate: null }
              : c
          )
        )
      }

      bumpHearings(caseId)

      addToast(
        nextHearing
          ? 'Next hearing date updated'
          : 'Hearing recorded'
      )
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not update the hearing'), 'error')
    }
  }

  function startMarkAsClient(nonClient, caseId = null) {
    setMarkTarget({ caseId, nonClient })
    setNewClientForm({
      ...EMPTY_CLIENT_FORM,
      name: nonClient.name || '',
      whatsappPhone: nonClient.phone || '',
      address: nonClient.address || '',
      relationName: nonClient.fatherName || ''
    })
    setShowAddClient('markNonClient')
  }

  async function finishMarkAsClient(created) {
    const { caseId, nonClient } = markTarget
    setMarkTarget(null)

    const partyName = String(nonClient.name || '').trim()
    const masked = isMaskedName(partyName)

    if (caseId == null) {
      setNewCaseForm(f => ({
        ...f,
        nonClients: f.nonClients.filter(n => n.key !== nonClient.key),
        markedParties: { ...(f.markedParties || {}), [created.id]: { ...nonClient, fromSide: f.clientSide } },
      }))
      selectClient(created)
      if (masked) {
        setNewCaseForm(f => {
          const current = f.titleEdited ? f.title : (f.addMode === 'CNR' && cnrCaseTitle(f.cnrDetail)) || ''
          const title = unmaskTitle(current, partyName, created.name, f.clientSide)
          return title === current ? f : { ...f, title, titleEdited: true }
        })
      }
      const fetchedName = String(nonClient.name || '').trim()
      if (!masked && fetchedName && fetchedName.toLowerCase() !== String(created.name || '').trim().toLowerCase()) {
        setNewCaseForm(f => ({ ...f, clientCaseNames: { ...(f.clientCaseNames || {}), [created.id]: fetchedName } }))
      }
      if (nonClient.subType) setCaseClientSubTypes(prev => ({ ...prev, [created.id]: nonClient.subType }))
      return
    }

    const c = cases.find(x => x.id === caseId)
    if (!c) return

    const title = masked ? unmaskTitle(c.title, partyName, created.name, c.clientSide) : c.title

    await handleUpdateCase(caseId, {
      ...(title !== c.title ? { title } : {}),
      additionalClientIds: caseHasClient(c, created.id)
        ? (c.additionalClients || []).map(x => x.id)
        : [...(c.additionalClients || []).map(x => x.id), created.id],
      clientSubTypes: nonClient.subType ? { [created.id]: nonClient.subType } : undefined,
      clientCaseNames: partyName && !masked ? { [created.id]: partyName } : undefined,
      nonClients: nonClientsOf(c).filter(n => n.id !== nonClient.id).map(toRequestParty),
    })
  }

  async function handleAddClient(
    fromCase = false
  ) {
    if (!newClientForm.name) {
      addToast(
        'Client name is required',
        'error'
      )

      return
    }

    const clientEmailError = emailError(newClientForm.email)
    if (clientEmailError) {
      addToast(clientEmailError, 'error')
      return
    }

    const whatsappPhoneError = indianPhoneError(
      newClientForm.whatsappPhone,
      { label: 'WhatsApp phone number' }
    )
    if (whatsappPhoneError) {
      addToast(whatsappPhoneError, 'error')
      return
    }

    const additionalPhoneError = indianPhoneError(newClientForm.additionalPhone)
    if (additionalPhoneError) {
      addToast(additionalPhoneError, 'error')
      return
    }

    const twin = clients.find(c => isSameClient(c, newClientForm))
    if (twin) {
      addToast(`"${twin.name}" is already in your clients. Use that client instead.`, 'error')
      return
    }

    try {
      const created =
        await clientsApi.create({
          ...newClientForm,
          name: newClientForm.name.trim(),
          relationType: newClientForm.relationName?.trim() ? (newClientForm.relationType || 'S/o') : '',
          relationName: (newClientForm.relationName || '').trim(),
          otherNames: cleanOtherNames(newClientForm.otherNames, newClientForm.name),
        })

      setClients(prev => [
        ...prev,
        created
      ])

      if (showAddClient === 'markNonClient' && markTarget) {
        await finishMarkAsClient(created)
      } else if (fromCase) {
        selectClient(created)
      }

      setShowAddClient(false)

      setNewClientForm({ ...EMPTY_CLIENT_FORM })

      addToast(
        'Client registered successfully'
      )
    } catch (e) {
      addToast(
        getErrorMessage(e, 'Failed to add client'),
        'error'
      )
    }
  }

  async function attachExistingClient(existing) {
    if (showAddClient === 'markNonClient' && markTarget) {
      await finishMarkAsClient(existing)
    } else if (showAddClient === 'fromCase') {
      selectClient(existing)
    }
    setShowAddClient(false)
    setNewClientForm({ ...EMPTY_CLIENT_FORM })
    addToast(`${existing.name} is already your client, so that client was used`)
  }

  async function handleUpdateClient(id, updates) {
    if (Object.prototype.hasOwnProperty.call(updates, 'whatsappPhone')) {
      const whatsappPhoneError = indianPhoneError(
        updates.whatsappPhone,
        { label: 'WhatsApp phone number' }
      )
      if (whatsappPhoneError) {
        addToast(whatsappPhoneError, 'error')
        return
      }
    }

    const additionalPhoneError = indianPhoneError(updates.additionalPhone)
    if (additionalPhoneError) {
      addToast(additionalPhoneError, 'error')
      return
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'email')) {
      const updateEmailError = emailError(updates.email)
      if (updateEmailError) {
        addToast(updateEmailError, 'error')
        return
      }
    }

    const oldName = clients.find(c => c.id === id)?.name

    try {
      const updated = await clientsApi.update(id, updates)

      if (oldName && updated?.name && updated.name !== oldName) {
        setCases(prev => prev.map(c => caseHasClient(c, id)
          ? { ...c, title: renameInCaseTitle(c.title, oldName, updated.name) }
          : c))
        setSelectedCase(prev => prev && caseHasClient(prev, id)
          ? { ...prev, title: renameInCaseTitle(prev.title, oldName, updated.name) }
          : prev)
      }

      setClients(prev =>
        prev.map(c =>
          c.id === id ? { ...c, ...updated } : c
        )
      )

      if (updated?.name && !isMaskedName(updated.name)) {
        const maskedCases = cases.filter(c => caseHasClient(c, id) && isMaskedName(clientNameInCase(c, id)))
        for (const c of maskedCases) {
          const masked = clientNameInCase(c, id)
          await handleUpdateCase(c.id, {
            title: unmaskTitle(renameInCaseTitle(c.title, oldName, updated.name), masked, updated.name, c.clientSide),
            clientCaseNames: { ...c.clientCaseNames, [id]: updated.name },
          })
        }
      }

      setSelectedClient(prev =>
        prev && prev.id === id ? { ...prev, ...updated } : prev
      )

      addToast('Client updated successfully')
    } catch (e) {
      if (e?.status > 0) {
        addToast(getErrorMessage(e, 'Could not save the client'), 'error')
        return
      }

      setClients(prev =>
        prev.map(c =>
          c.id === id ? { ...c, ...updates } : c
        )
      )

      setSelectedClient(prev =>
        prev && prev.id === id ? { ...prev, ...updates } : prev
      )

      addToast('Client saved locally')
    }
  }

  async function handleDeleteClient(id) {
    try {
      await clientsApi.remove(id)

      setClients(prev =>
        prev.filter(c => c.id !== id)
      )

      if (selectedClient?.id === id) {
        setSelectedClient(null)
      }

      addToast('Client deleted')
    } catch (e) {
      if (e?.status > 0) {
        addToast(getErrorMessage(e, 'Could not delete the client'), 'error')
        return
      }

      setClients(prev =>
        prev.filter(c => c.id !== id)
      )

      if (selectedClient?.id === id) {
        setSelectedClient(null)
      }

      addToast('Client deleted locally')
    }
  }

  async function handleUploadDoc() {
    if (
      !docName.trim() ||
      !uploadDocCaseId
    ) {
      return
    }

    const resolvedType = docType

    try {
      const formData =
        new FormData()

      if (
        fileRef.current?.files[0]
      ) {
        formData.append(
          'file',
          fileRef.current.files[0]
        )
      }

      formData.append(
        'name',
        docName.trim()
      )

      formData.append(
        'type',
        resolvedType
      )

      const uploaded =
        await casesApi.uploadDoc(
          uploadDocCaseId,
          formData
        )

      setCases(prev =>
        prev.map(c =>
          c.id === uploadDocCaseId
            ? {
                ...c,
                documents: [
                  ...(c.documents || []),
                  { ...uploaded, type: uploaded.type || resolvedType }
                ]
              }
            : c
        )
      )

      setUploadDocCaseId(null)
      setDocName('')
      setDocType('')

      addToast(
        'Document uploaded'
      )
    } catch (e) {
      addToast(
        getErrorMessage(e, 'Upload failed — document not saved'),
        'error'
      )
    }
  }

  async function handleDeleteDocument(caseId, docId) {
    try {
      await documentsApi.remove(docId)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not delete document'), 'error')
      return
    }

    setCases(prev =>
      prev.map(c =>
        c.id === caseId
          ? {
              ...c,
              documents: (c.documents || []).filter(
                d => d.id !== docId
              )
            }
          : c
      )
    )

    setHearingsVersion(v => v + 1)

    addToast('Document deleted')
  }

  async function handleDownloadDocument(doc) {
    if (!doc?.id) return

    try {
      await documentsApi.download(
        doc.id,
        downloadNameOf(doc)
      )
    } catch (e) {
      addToast(getErrorMessage(e, 'Download failed'), 'error')
    }
  }

  async function handleViewDocument(doc) {
    if (!doc?.id) return

    try {
      const url = await documentsApi.previewBlob(doc.id)
      setDocPreview({ url, title: doc.name || doc.fileName || 'Document' })
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not open document'), 'error')
    }
  }

  function closeDocPreview() {
    if (docPreview) URL.revokeObjectURL(docPreview.url)
    setDocPreview(null)
  }

  async function handleUploadClientDoc() {
    if (
      !clientDocName.trim() ||
      !clientDocType ||
      !uploadDocClientId
    ) {
      return
    }

    const resolvedType =
      clientDocType === 'Other (Type Manually)'
        ? (clientDocTypeCustom || 'Other')
        : clientDocType

    try {
      const formData = new FormData()

      if (clientFileRef.current?.files[0]) {
        formData.append('file', clientFileRef.current.files[0])
      }

      formData.append('name', clientDocName.trim())
      formData.append('type', resolvedType)

      const uploaded = await clientsApi.uploadDoc(
        uploadDocClientId,
        formData
      )

      const withType = { ...uploaded, type: uploaded.type || resolvedType }

      setClients(prev =>
        prev.map(cl =>
          cl.id === uploadDocClientId
            ? { ...cl, documents: [...(cl.documents || []), withType] }
            : cl
        )
      )

      setSelectedClient(prev =>
        prev && prev.id === uploadDocClientId
          ? { ...prev, documents: [...(prev.documents || []), withType] }
          : prev
      )

      setUploadDocClientId(null)
      setClientDocName('')
      setClientDocType('')
      setClientDocTypeCustom('')

      addToast('Document uploaded')
    } catch (e) {
      addToast(
        getErrorMessage(e, 'Upload failed — document not saved'),
        'error'
      )
    }
  }

  async function handleDeleteClientDocument(clientId, docId) {
    try {
      await documentsApi.remove(docId)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not delete document'), 'error')
      return
    }

    setClients(prev =>
      prev.map(cl =>
        cl.id === clientId
          ? { ...cl, documents: (cl.documents || []).filter(d => d.id !== docId) }
          : cl
      )
    )

    setSelectedClient(prev =>
      prev && prev.id === clientId
        ? { ...prev, documents: (prev.documents || []).filter(d => d.id !== docId) }
        : prev
    )

    addToast('Document deleted')
  }

  async function handleUploadAdvocateDoc() {
    if (!advocateDocName.trim()) return

    const resolvedType = 'Other'

    try {
      const formData = new FormData()

      if (advocateFileRef.current?.files[0]) {
        formData.append('file', advocateFileRef.current.files[0])
      }

      formData.append('name', advocateDocName.trim())
      formData.append('type', resolvedType)

      const uploaded = await documentsApi.uploadAdvocate(formData)

      setAdvocateDocs(prev => [
        ...prev,
        { ...uploaded, type: uploaded.type || resolvedType }
      ])

      setUploadDocAdvocate(false)
      setAdvocateDocName('')

      addToast('Document uploaded')
    } catch (e) {
      addToast(getErrorMessage(e, 'Upload failed — document not saved'), 'error')
    }
  }

  async function handleRenameDocument(doc, newName) {
    const name = String(newName || '').trim()
    if (!doc?.id || !name) return false

    try {
      const saved = await documentsApi.rename(doc.id, name)
      const shown = saved?.name || name
      const rename = d => (d.id === doc.id ? { ...d, name: shown } : d)

      setCases(prev => prev.map(c => (c.documents || []).some(d => d.id === doc.id) ? { ...c, documents: c.documents.map(rename) } : c))
      setClients(prev => prev.map(cl => (cl.documents || []).some(d => d.id === doc.id) ? { ...cl, documents: cl.documents.map(rename) } : cl))
      setSelectedClient(prev => prev && (prev.documents || []).some(d => d.id === doc.id) ? { ...prev, documents: prev.documents.map(rename) } : prev)
      setAdvocateDocs(prev => prev.map(rename))

      addToast('Document renamed')
      return true
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not rename the document'), 'error')
      return false
    }
  }

  async function handleDeleteAdvocateDoc(docId) {
    try {
      await documentsApi.remove(docId)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not delete document'), 'error')
      return
    }

    setAdvocateDocs(prev => prev.filter(d => d.id !== docId))

    addToast('Document deleted')
  }

  async function handleUploadEvidence() {
    if (
      !evidenceName.trim() ||
      !['Client', 'Case'].includes(evidenceCategory) ||
      !evidenceTargetId
    ) {
      return
    }

    const resolvedType = `Evidence - ${evidenceCategory}`

    try {
      const formData = new FormData()

      if (evidenceFileRef.current?.files[0]) {
        formData.append('file', evidenceFileRef.current.files[0])
      }

      formData.append('name', evidenceName.trim())
      formData.append('type', resolvedType)

      if (evidenceCategory === 'Client') {
        const uploaded = await clientsApi.uploadDoc(evidenceTargetId, formData)
        const withType = { ...uploaded, type: uploaded.type || resolvedType }

        setClients(prev =>
          prev.map(cl =>
            cl.id === evidenceTargetId
              ? { ...cl, documents: [...(cl.documents || []), withType] }
              : cl
          )
        )
      } else if (evidenceCategory === 'Case') {
        const uploaded = await casesApi.uploadDoc(evidenceTargetId, formData)
        const withType = { ...uploaded, type: uploaded.type || resolvedType }

        setCases(prev =>
          prev.map(c =>
            c.id === evidenceTargetId
              ? { ...c, documents: [...(c.documents || []), withType] }
              : c
          )
        )
      }

      setShowUploadEvidence(false)
      setEvidenceCategory('')
      setEvidenceTargetId(null)
      setEvidenceName('')

      addToast('Evidence uploaded')
    } catch (e) {
      addToast(getErrorMessage(e, 'Upload failed — evidence not saved'), 'error')
    }
  }

  async function addTodo(todo) {
    try {
      const created =
        await tasksApi.create(todo)

      setTodos(prev => [
        ...prev,
        created
      ])

      addToast('Task added')
    } catch (e) {
      if (e?.status > 0) {
        addToast(getErrorMessage(e, 'Could not add the task'), 'error')
        return
      }

      setTodos(prev => [
        ...prev,
        {
          ...todo,
          id: Date.now()
        }
      ])

      addToast(
        'Task added locally'
      )
    }
  }

  async function updateTodo(
    id,
    updates
  ) {
    try {
      const updated =
        await tasksApi.update(
          id,
          updates
        )

      setTodos(prev =>
        prev.map(t =>
          t.id === id
            ? {
                ...t,
                ...updated
              }
            : t
        )
      )

      return true
    } catch (e) {
      if (e?.status > 0) {
        addToast(getErrorMessage(e, 'Could not update the task'), 'error')
        return false
      }

      setTodos(prev =>
        prev.map(t =>
          t.id === id
            ? {
                ...t,
                ...updates
              }
            : t
        )
      )

      return true
    }
  }

  async function deleteTodo(id) {
    try {
      await tasksApi.remove(id)

      setTodos(prev =>
        prev.filter(t => t.id !== id)
      )

      addToast('Task deleted')
    } catch (e) {
      if (e?.status > 0) {
        addToast(getErrorMessage(e, 'Could not delete the task'), 'error')
        return
      }

      setTodos(prev =>
        prev.filter(t => t.id !== id)
      )

      addToast('Task deleted locally')
    }
  }

  async function addTaskCategory(name) {
    try {
      const created = await taskCategoriesApi.create(name)
      setTaskCategories(prev => (prev.some(c => c.id === created.id) ? prev : [...prev, created]))
      return created.name
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not add the category'), 'error')
      return null
    }
  }

  async function deleteTaskCategory(name, id) {
    try {
      if (id != null) await taskCategoriesApi.remove(id)
      const key = name.trim().toLowerCase()
      const moved = todos.filter(t => (t.category || '').trim().toLowerCase() === key)
      if (id == null) await Promise.all(moved.map(t => tasksApi.update(t.id, { category: '' })))
      setTaskCategories(prev => prev.filter(c => c.id !== id && c.name.trim().toLowerCase() !== key))
      setTodos(prev => prev.map(t => ((t.category || '').trim().toLowerCase() === key ? { ...t, category: null } : t)))
      addToast('Category removed')
      return true
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not remove the category'), 'error')
      return false
    }
  }

  function getCaseFeeSummary(c) {
    return caseFeeSummary(c)
  }

  async function toggleFeePaid(caseId, itemKey) {
    const c = cases.find(x => x.id === caseId)

    if (!c) {
      return
    }

    let updates = {}

    if (itemKey === 'total') {
      updates = { totalFeePaid: !c.totalFeePaid }
    } else if (itemKey === 'initial') {
      updates = { initialPaid: !c.initialPaid }
    } else if (itemKey.startsWith('hearing-')) {
      const rowId = Number(itemKey.replace('hearing-', ''))

      updates = {
        hearingFees: (c.hearingFees || []).map(row => {
          if (row.id !== rowId) return row

          const amount = row.amount !== '' && row.amount != null
            ? Number(row.amount) || 0
            : Number(c.dateWiseAmount) || 0

          const currentlyPaid = row.amountReceived !== '' && row.amountReceived != null
            ? Number(row.amountReceived) >= amount
            : !!row.paid

          return currentlyPaid
            ? { ...row, paid: false, amountReceived: 0 }
            : { ...row, paid: true, amountReceived: amount }
        })
      }
    } else if (itemKey.startsWith('stage-')) {
      const rowId = Number(itemKey.replace('stage-', ''))

      updates = {
        stageFees: (c.stageFees || []).map(row =>
          row.id === rowId
            ? { ...row, paid: !row.paid }
            : row
        )
      }
    }

    await handleUpdateCase(caseId, updates)
  }

  const transactions = cases.flatMap(c => {
    const client = clients.find(
      cl => Number(cl.id) === Number(c.clientId)
    )

    const { items } = getCaseFeeSummary(c)

    const recordedOn = caseCreatedDate(c)

    return items.map(item => ({
      id: `${c.id}-${item.key}`,
      caseId: c.id,
      caseTitle: c.title,
      caseNo: c.caseNo,
      clientId: c.clientId,
      clientName: c.clientName || client?.name || 'Unknown',
      clientNames: caseClientNames(c, clients),
      description: item.label,
      date: item.date,
      recordedOn,
      amount: item.amount,
      status: item.paid ? 'Paid' : 'Due'
    }))
  })

  const calendarDateKey = formatDate(calendarDate)

  const calendarHearingRecords = (() => {
    const byId = new Map()
    hearingRecords.forEach(h => byId.set(h.id, h))
    monthHearings.forEach(h => byId.set(h.id, h))
    return [...byId.values()].filter(h => h.outcome !== WITHDRAWN_OUTCOME && !isMiscOnlyHearing(h))
  })()

  const hearingCaseIdsByDate = (() => {
    const caseIdsByDate = new Map()
    const caseIds = new Set(cases.map(c => c.id))
    const add = (date, caseId) => {
      if (!date) return
      if (!caseIdsByDate.has(date)) caseIdsByDate.set(date, new Set())
      caseIdsByDate.get(date).add(caseId)
    }

    cases.forEach(c => add(c.nextHearing, c.id))
    calendarHearingRecords.forEach(h => {
      if (caseIds.has(h.caseId)) add(h.date, h.caseId)
    })
    miscHearingCaseIdsByDate.forEach((ids, date) => ids.forEach(id => add(date, id)))

    return caseIdsByDate
  })()

  const hearingCountsByDate = new Map([...hearingCaseIdsByDate].map(([date, ids]) => [date, ids.size]))

  const hearingLimitFor = dateStr => hearingLimits.overrides[dateStr] ?? hearingLimits.defaultLimit ?? null

  const isDayFull = (dateStr, caseId = null) => {
    const limit = hearingLimitFor(dateStr)
    if (limit == null) return false
    const ids = hearingCaseIdsByDate.get(dateStr)
    const count = ids ? ids.size - (caseId != null && ids.has(caseId) ? 1 : 0) : 0
    return count >= limit
  }

  const dayFullProblem = (dateStr, caseId = null) => {
    if (!isDayFull(dateStr, caseId)) return ''
    const limit = hearingLimitFor(dateStr)
    return `This date already has ${limit} hearing${limit === 1 ? '' : 's'}, the daily limit`
  }

  const hearingCountsByCase = (() => {
    const counts = new Map()
    hearingRecords.forEach(h => {
      if (h.caseId == null || isMiscOnlyHearing(h)) return
      counts.set(h.caseId, (counts.get(h.caseId) || 0) + 1)
    })
    miscHearingCounts.forEach((n, caseId) => counts.set(caseId, (counts.get(caseId) || 0) + n))
    return counts
  })()

  const todayCases = (() => {
    const heardOnDate = new Set(
      calendarHearingRecords.filter(h => h.date === calendarDateKey).map(h => h.caseId)
    )

    return cases.filter(
      c => c.nextHearing === calendarDateKey || heardOnDate.has(c.id)
    )
  })()

  const filteredCases =
    filterStatus === 'All'
      ? cases
      : cases.filter(
          c =>
            c.status ===
            filterStatus
        )

  const whatsapp = useWhatsApp({
    cases, setCases, clients, addToast, getCaseFeeSummary, openClientForEdit
  })

  return (
    <AppContext.Provider
      value={{
        loggedIn,

        dataLoaded,

        currentUser,

        authPage,
        setAuthPage,

        authError,

        planPromptOpen,
        finishPlanPrompt: () => setPlanPromptOpen(false),
        courtPromptOpen,
        finishCourtPrompt: () => setCourtPromptOpen(false),

        loginForm,
        setLoginForm,
        loginType,
        setLoginType,

        regForm,
        setRegForm,

        otpSent,
        otpCode,
        setOtpCode,
        otpVerified,
        otpSending,
        otpVerifying,
        otpResendInSec,
        handleSendOtp,
        handleVerifyOtp,

        handleLogin,
        handleRegister,
        handleGoogleLogin,
        handleGoogleRegister,
        googlePending,
        completeGoogleSignup,
        cancelGooglePending,
        handleLogout,
        switchAccount,
        addAccount,

        isResettingPassword,
        forgotForm,
        setForgotForm,
        forgotOtpSent,
        forgotSending,
        forgotResetting,
        forgotResendInSec,
        startForgotPassword,
        cancelForgotPassword,
        handleSendForgotOtp,
        handleResetForgottenPassword,

        isChangingEmail,
        emailChangeForm,
        setEmailChangeForm,
        emailChangeOtpSent,
        emailChangeSending,
        emailChangeConfirming,
        emailChangeResendInSec,
        startChangeEmail,
        cancelChangeEmail,
        handleSendEmailChangeOtp,
        handleConfirmEmailChange,

        isAdmin,
        isAdminRoute,
        isCorporateRoute,
        isAssociate,

        handleDownloadDocument,
        handleViewDocument,
        docPreview,
        setDocPreview,
        closeDocPreview,

        isEditingProfile,

        profileForm,
        setProfileForm,

        startEditProfile,
        cancelEditProfile,
        handleUpdateProfile,
        handleUpdateProfilePicture,
        handleUpdateQrCode,
        handleUpdateUpiId,

        isChangingPassword,
        passwordForm,
        setPasswordForm,
        startChangePassword,
        cancelChangePassword,
        handleChangePassword,
        handleSetPassword,
        handleDeactivateAccount,
        handleDeleteAccount,

        activeNav,
        setActiveNav,
        openCase,
        openCaseWindow,
        caseWindowRequest,
        setCaseWindowRequest,
        justSignedOut,

        transactionsUnlocked,
        unlockTransactions,
        updateCurrentUser,

        clients,
        cases,
        setCases,

        calendarDate,
        setCalendarDate,

        calendarViewDate,
        setCalendarViewDate,

        todayCases,
        filteredCases,

        holidays,

        noHearingDates,
        noHearingReasons,
        toggleNoHearingDate,
        updateNoHearingReason,

        showAddCase,
        setShowAddCase,
        scanCnr,
        setScanCnr,

        showAddClient,
        setShowAddClient,

        uploadDocCaseId,
        setUploadDocCaseId,

        selectedCase,
        setSelectedCase,

        filterStatus,
        setFilterStatus,

        nextHearingCaseId,
        openNextHearing,
        closeNextHearing,
        handleSaveNextHearing,

        hearingsVersion,
        bumpHearings,
        syncCaseNextHearing, syncCaseDisposal,

        hearingCountsByDate,
        hearingCountsByCase,
        miscHearingCounts,

        hearingLimits,
        hearingLimitFor,
        isDayFull,
        dayFullProblem,
        saveDefaultHearingLimit,
        saveHearingLimitForDate,

        calendarDateKey,

        transactionCaseId,
        setTransactionCaseId,

        expandedHearingCaseId,
        setExpandedHearingCaseId,

        judgeLeaveJumpQuery,
        setJudgeLeaveJumpQuery,

        newCaseForm,
        setNewCaseForm,

        caseClients,

        selectClient,
        markTarget,
        startMarkAsClient,
        changeClientSide,
        remapClientSubTypes,
        removeCaseClient,
        unmarkCaseClient,
        resetCaseModal,
        openAddCase,
        openAddCaseForClient,
        openAddFetchedCase,
        fetchedCnr,
        setFetchedCnr,

        editingCaseId,
        openEditCase,

        addHearingFeeRow,
        updateHearingFeeRow,
        removeHearingFeeRow,

        handleDeleteCase,
        handleUpdateCase,
        handleSaveCase,

        getCaseFeeSummary,
        toggleFeePaid,
        transactions,

        invoiceCaseId,
        setInvoiceCaseId,

        feeOnlyCaseId,
        feeOnlyForm,
        feeOnlyFocusDate,
        feeOnlyReadOnly,
        setFeeOnlyForm,
        openEditFee,
        closeFeeOnly,
        addFeeOnlyHearingRow,
        updateFeeOnlyHearingRow,
        removeFeeOnlyHearingRow,
        handleSaveFeeOnly,

        newClientForm,
        setNewClientForm,

        handleAddClient,
        attachExistingClient,
        handleUpdateClient,
        handleDeleteClient,

        selectedClient,
        setSelectedClient,
        clientEditRequest,
        setClientEditRequest,

        docName,
        setDocName,

        docType,
        setDocType,

        fileRef,

        handleUploadDoc,
        handleDeleteDocument,

        uploadDocClientId,
        setUploadDocClientId,

        clientDocName,
        setClientDocName,
        clientDocType,
        setClientDocType,
        clientDocTypeCustom,
        setClientDocTypeCustom,

        clientFileRef,

        handleUploadClientDoc,
        handleDeleteClientDocument,

        advocateDocs,

        uploadDocAdvocate,
        setUploadDocAdvocate,

        advocateDocName,
        setAdvocateDocName,

        advocateFileRef,

        handleUploadAdvocateDoc,
        handleDeleteAdvocateDoc,

        renameDocTarget,
        setRenameDocTarget,
        handleRenameDocument,

        showUploadEvidence,
        setShowUploadEvidence,

        evidenceCategory,
        setEvidenceCategory,
        evidenceTargetId,
        setEvidenceTargetId,
        evidenceName,
        setEvidenceName,

        evidenceFileRef,

        handleUploadEvidence,

        todos,
        addTodo,
        updateTodo,
        deleteTodo,
        taskCategories,
        addTaskCategory,
        deleteTaskCategory,

        toasts,
        addToast,

        ...whatsapp
      }}
    >

      {children}

    </AppContext.Provider>
  )
}

export function useApp() {
  return useContext(
    AppContext
  )
}