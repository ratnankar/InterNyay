const BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8080/api' : '')

import { makeApiError, makeNetworkError, ApiError, MESSAGES } from '../utils/errorMessages'
import { forgetAccountByToken, replaceToken } from '../utils/accounts'
import { canEmbedPdf } from '../utils/pdfSupport'
import { printPages } from '../utils/printPages'
import { askCaptcha, isCaptchaChallenge } from '../utils/captchaDesk'
import { actionKey, beginAction, endAction, pingOtherTabs, startServerSync } from '../utils/busyStore'

async function http(url, options) {
  try {
    return await fetch(url, options)
  } catch (e) {
    if (e?.name === 'AbortError') throw e
    throw makeNetworkError(e)
  }
}

const inFlight = new Map()

function formKey(fd) {
  return [...fd.entries()]
    .map(([k, v]) => (typeof v === 'string' ? `${k}=${v}` : `${k}=file:${v.name}:${v.size}:${v.lastModified}`))
    .join('&')
}

function dedupe(key, send, action) {
  if (inFlight.has(key)) return new Promise(() => {})
  const promise = send()
  inFlight.set(key, promise)
  beginAction(action)
  pingOtherTabs()
  const release = () => { inFlight.delete(key); endAction(action) }
  promise.then(release, release)
  return promise
}

let sessionEnding = false

const CLIENT_PLATFORM = (() => {
  try { return navigator.userAgentData?.platform || '' } catch { return '' }
})()

const CLIENT_BROWSER = (() => {
  try {
    const brands = (navigator.userAgentData?.brands || []).map(b => b.brand)
    const named = brands.filter(b => !/not.?a.?brand|^chromium$/i.test(b))
    const pick = named.find(b => !/^google chrome$/i.test(b)) || named[0] || ''
    return pick.replace(/^Microsoft Edge$/i, 'Edge').replace(/^Google Chrome$/i, 'Chrome')
  } catch { return '' }
})()

const CLIENT_HEADERS = {
  ...(CLIENT_PLATFORM && { 'X-Client-Platform': CLIENT_PLATFORM }),
  ...(CLIENT_BROWSER && { 'X-Client-Browser': CLIENT_BROWSER }),
}

async function rawRequest(method, path, { body, params, signal } = {}) {
  const url = new URL(`${BASE_URL}${path}`)
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v)
    })
  }

  const options = {
    method,
    headers: { 'Content-Type': 'application/json', ...CLIENT_HEADERS },
    signal,
  }

  const token = localStorage.getItem('internyay_token')
  if (token) options.headers['Authorization'] = `Bearer ${token}`

  if (body) options.body = JSON.stringify(body)

  const res = await http(url.toString(), options)

  const renewed = token && res.headers.get('X-Refreshed-Token')
  if (renewed) replaceToken(token, renewed)

  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login') && !sessionEnding) {
      sessionEnding = true
      forgetAccountByToken(token)
      localStorage.removeItem('internyay_token')
      localStorage.removeItem('internyay_user')
      try { sessionStorage.setItem('internyay_notice', MESSAGES.session) } catch {}
      window.location.reload()
    }

    const error = await res.json().catch(() => ({}))
    throw makeApiError(res.status, error.message, { signedIn: !!token && !path.startsWith('/auth/login') })
  }

  if (res.status === 204 || res.status === 202 || res.headers.get('Content-Length') === '0') return null
  const text = await res.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    throw new ApiError(MESSAGES.server, { status: res.status })
  }
}

function request(method, path, opts = {}) {
  if (method === 'GET') return rawRequest(method, path, opts)
  const key = `${method} ${path} ${JSON.stringify(opts.params || {})} ${JSON.stringify(opts.body ?? null)}`
  return dedupe(key, () => rawRequest(method, path, opts), actionKey(method, path, opts.params))
}

async function withCaptcha(call, action) {
  if (action) beginAction(action)
  try {
    const res = await call
    return isCaptchaChallenge(res) ? await askCaptcha(res) : res
  } finally {
    if (action) endAction(action)
  }
}

const get   = (path, opts) => request('GET',    path, opts)
const post  = (path, opts) => request('POST',   path, opts)
const put   = (path, opts) => request('PUT',    path, opts)
const del   = (path, opts) => request('DELETE', path, opts)

const authHeaders = () => {
  const token = localStorage.getItem('internyay_token')
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function postForm(path, formData) {
  return dedupe(`POST ${path} ${formKey(formData)}`, () => sendForm('POST', path, formData), actionKey('POST', path))
}

async function sendForm(method, path, formData) {
  const res = await http(`${BASE_URL}${path}`, {
    method,
    headers: authHeaders(),
    body: formData,
  })
  if (!res.ok) {
    const error = await res.json().catch(() => ({}))
    throw makeApiError(res.status, error.message)
  }
  return res.json()
}

function putForm(path, formData) {
  return dedupe(`PUT ${path} ${formKey(formData)}`, () => sendForm('PUT', path, formData), actionKey('PUT', path))
}

async function fileBlob(path, options = {}) {
  const res = await http(`${BASE_URL}${path}`, { ...options, headers: { ...authHeaders(), ...options.headers } })
  if (!res.ok) {
    const error = await res.json().catch(() => ({}))
    throw makeApiError(res.status, error.message)
  }
  return res.blob()
}

const blobUrl = async (path, options) => URL.createObjectURL(await fileBlob(path, options))

async function saveAs(path, fileName) {
  const url = await blobUrl(path)
  const a   = document.createElement('a')
  a.href = url
  a.download = fileName || 'document'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

const causeSearch = {
  districts: ()                  => get('/cause-list/districts'),
  complexes: (district)          => get('/cause-list/complexes', { params: { district } }),
  courts:    (district, complex) => get('/cause-list/courts', { params: { district, complex } }),
  search:    (body, signal)      => post('/cause-list/search', { body, signal }),
  prepare:   (district)          => get('/cause-list/prepare', { params: { district } }),
  rest:      (id, signal)        => get(`/cause-list/search/${encodeURIComponent(id)}/rest`, { signal }),
  answer:    (id, captcha, signal) => post(`/cause-list/search/${encodeURIComponent(id)}/answer`, { body: { captcha }, signal }),
  refresh:   (id, signal)        => post(`/cause-list/search/${encodeURIComponent(id)}/refresh`, { signal }),
}

const caseSearch = {
  options: params        => get('/case-search/options', { params }),
  search:  body          => post('/case-search/search', { body }),
  answer:  (id, captcha) => post(`/case-search/search/${encodeURIComponent(id)}/answer`, { body: { captcha } }),
  refresh: id            => post(`/case-search/search/${encodeURIComponent(id)}/refresh`),
}

const courtPreferences = {
  get:  ()           => get('/court-preferences'),
  save: (courtIds)   => put('/court-preferences', { body: { courtIds } }),
}

export const ecourtsImport = {
  get:   ()                   => get('/ecourts-import'),
  save:  (items, updatedAt)   => put('/ecourts-import', { body: { items, updatedAt } }),
  clear: ()                   => del('/ecourts-import'),
}

const courts = {
  list:   ()     => get('/courts'),
  add:    (body) => post('/courts', { body }),
  remove: (id, scope = 'row') => del(`/courts/${id}`, { params: { scope } }),
  setMahila: (id, mahilaCourt) => put(`/courts/${id}/mahila`, { body: { mahilaCourt } }),
  setJuvenileJusticeBoard: (court, juvenileJusticeBoard) => put('/courts/jjb', { body: { court, juvenileJusticeBoard } }),
  move:   (id, body) => put(`/courts/${id}/move`, { body }),
  rename: (body) => put('/courts/rename', { body }),
}

const quickAccess = {
  getJudgesOnLeave:  (params) => get('/quick-access/judges-on-leave', { params }),
}

const judgesList = {
  list:   (params)   => get('/quick-access/judges-list', { params }),
  search: (params)   => get('/quick-access/judges-list/search', { params }),
  courtNumbers: (params) => get('/quick-access/judges-list/court-numbers', { params }),
  courtNoLog:   (params) => get('/quick-access/judges-list/court-no-log', { params }),
  addCourtNo:    (id, body)           => post(`/quick-access/judges-list/${id}/court-numbers`, { body }),
  updateCourtNo: (id, recordId, body) => put(`/quick-access/judges-list/${id}/court-numbers/${recordId}`, { body }),
  removeCourtNo: (id, recordId)       => del(`/quick-access/judges-list/${id}/court-numbers/${recordId}`),
  changeJudge:   (id, body)           => post(`/quick-access/judges-list/${id}/change-judge`, { body }),
  create: (formData) => postForm('/quick-access/judges-list', formData),
  update: (id, formData) => putForm(`/quick-access/judges-list/${id}`, formData),
  remove: (id)       => del(`/quick-access/judges-list/${id}`),
}

const judgeProfiles = {
  list:   ()               => get('/quick-access/judge-profiles'),
  create: (formData)       => postForm('/quick-access/judge-profiles', formData),
  update: (id, formData)   => putForm(`/quick-access/judge-profiles/${id}`, formData),
  remove: (id)             => del(`/quick-access/judge-profiles/${id}`),
}

const districtPdfs = {
  list:    (section)           => get('/quick-access/district-pdfs', { params: { section } }),
  fileUrl: (section, district) =>
    blobUrl(`/quick-access/district-pdfs/file?section=${encodeURIComponent(section)}&district=${encodeURIComponent(district)}`),
  upload:  (section, district, file) => {
    const body = new FormData()
    body.append('section', section)
    body.append('district', district)
    body.append('file', file)
    return postForm('/quick-access/district-pdfs', body)
  },
  remove:  (section, district) => del('/quick-access/district-pdfs', { params: { section, district } }),
}

const bailRoster = {
  list:   (params)   => get('/quick-access/bail-roster', { params }),
  create: (formData) => postForm('/quick-access/bail-roster', formData),
  update: (id, formData) => putForm(`/quick-access/bail-roster/${id}`, formData),
  remove: (id)       => del(`/quick-access/bail-roster/${id}`),
}

const dutyMagistrate = {
  list:   (params)   => get('/quick-access/duty-magistrate', { params }),
  create: (formData) => postForm('/quick-access/duty-magistrate', formData),
  update: (id, formData) => putForm(`/quick-access/duty-magistrate/${id}`, formData),
  remove: (id)       => del(`/quick-access/duty-magistrate/${id}`),
}

export const cases = {
  list:      (params)       => get('/cases', { params }),
  hearingLeave: (params)    => get('/cases/hearing-leave', { params }),
  refreshCauseList: (id, date) => withCaptcha(post(`/cases/${id}/cause-list/refresh`, { params: { date } }), actionKey('POST', `/cases/${id}/cause-list/refresh`, { date })),

  fileNumbers: ()           => get('/cases/file-numbers'),
  exchangeFileNumber: (id, fileSeq) => post(`/cases/${id}/file-number/exchange`, { body: { fileSeq } }),
  changeFileNumber: (id, fileSeq) => post(`/cases/${id}/file-number/change`, { body: { fileSeq } }),

  hearings:  (id)           => get(`/cases/${id}/hearings`),

  updateNextHearing: (id, body) => put(`/cases/${id}/next-hearing`, { body }),

  refreshHearing: (id)      => withCaptcha(post(`/cases/${id}/refresh-hearing`), actionKey('POST', `/cases/${id}/refresh-hearing`)),

  cnrStart:   (cnr, view)   => post('/cases/cnr/start', { params: view ? { cnr, view } : { cnr } }),
  cnrAnswer:  (id, captcha) => post(`/cases/cnr/${encodeURIComponent(id)}/answer`, { body: { captcha } }),
  cnrRefresh: (id)          => post(`/cases/cnr/${encodeURIComponent(id)}/refresh`),
  cnrOrder:   (id, index)   => blobUrl(`/cases/cnr/${encodeURIComponent(id)}/orders/${index}`),

  create:    (body)         => post('/cases', { body }),
  update:    (id, body)     => put(`/cases/${id}`, { body }),
  remove:    (id)           => del(`/cases/${id}`),
  getDocs:   (id)           => get(`/cases/${id}/documents`),
  uploadDoc: (id, formData) => postForm(`/cases/${id}/documents`, formData),
}

export const clients = {
  list:   (params)   => get('/clients', { params }),
  create: (body)     => post('/clients', { body }),
  update: (id, body) => put(`/clients/${id}`, { body }),
  remove: (id)       => del(`/clients/${id}`),
  uploadDoc: (id, formData) => postForm(`/clients/${id}/documents`, formData),
}

export const hearings = {
  list:    (params)   => get('/hearings', { params }),

  update:  (id, body) => put(`/hearings/${id}`, { body }),
  remove:  (id)       => del(`/hearings/${id}`),

  uploadOrder: (id, file) => {
    const body = new FormData()
    body.append('file', file)
    return postForm(`/hearings/${id}/order`, body)
  },

  removeOrder: (id) => del(`/hearings/${id}/order`),

  fetchOrder: (id) => withCaptcha(post(`/hearings/${id}/order/fetch`), actionKey('POST', `/hearings/${id}/order/fetch`)),
}

export const tasks = {
  list:     (params)   => get('/tasks', { params }),
  create:   (body)     => post('/tasks', { body }),
  update:   (id, body) => put(`/tasks/${id}`, { body }),
  remove:   (id)       => del(`/tasks/${id}`),
}

export const taskCategories = {
  list:     ()     => get('/task-categories'),
  create:   (name) => post('/task-categories', { body: { name } }),
  remove:   (id)   => del(`/task-categories/${id}`),
}

const officeExpenses = {
  list:     ()          => get('/office-expenses'),
  create:   (body)      => post('/office-expenses', { body }),
  setPaid:  (id, paid)  => put(`/office-expenses/${id}/paid`, { body: { paid } }),
  remove:   (id)        => del(`/office-expenses/${id}`),
}

const attendance = {
  month:   (month) => get(`/attendance?month=${encodeURIComponent(month)}`),
  markDay: (body)  => put('/attendance/day', { body }),
}

export const documents = {
  list:     (params)    => get('/documents', { params }),

  uploadAdvocate: (formData)   => postForm('/documents/advocate', formData),

  download: (id, fileName) => saveAs(`/documents/${id}/download`, fileName),

  previewBlob: (id) => blobUrl(`/documents/${id}/preview`),

  rename:   (id, name)  => put(`/documents/${id}/name`, { body: { name } }),

  remove:   (id)        => del(`/documents/${id}`),
}

export const miscApplications = {
  list:    (params)   => get('/misc-applications', { params }),
  counts:  ()         => get('/misc-applications/counts'),
  get:     (id)       => get(`/misc-applications/${id}`),
  forClient: (clientId) => get(`/misc-applications/by-client/${clientId}`),
  onDate:  (date)     => get('/misc-applications/on', { params: { date } }),
  hearingCounts: ()   => get('/misc-applications/hearing-counts'),
  hearingDates: ()    => get('/misc-applications/hearing-dates'),
  create:  (body)     => post('/misc-applications', { body }),
  update:  (id, body) => put(`/misc-applications/${id}`, { body }),
  remove:  (id)       => del(`/misc-applications/${id}`),

  dispose: (id, disposedOn, outcome) => put(`/misc-applications/${id}/dispose`, { body: { outcome, ...(disposedOn ? { disposedOn } : {}) } }),
  reopen:  (id)       => put(`/misc-applications/${id}/reopen`),
  linkCase: (id, caseId) => put(`/misc-applications/${id}/link-case`, { body: { caseId } }),

  updateHearing: (id, hearingId, date, note) => put(`/misc-applications/${id}/hearings/${hearingId}`, { body: { date, note: note || '' } }),
  removeHearing: (id, hearingId)       => del(`/misc-applications/${id}/hearings/${hearingId}`),

  uploadDoc: (id, file, role) => {
    const body = new FormData()
    body.append('file', file)
    body.append('role', role)
    return postForm(`/misc-applications/${id}/documents`, body)
  },
  removeDoc: (id, docId) => del(`/misc-applications/${id}/documents/${docId}`),
}

const mediations = {
  list:    (params)   => get('/mediations', { params }),
  counts:  ()         => get('/mediations/counts'),
  get:     (id)       => get(`/mediations/${id}`),
  onDate:  (date)     => get('/mediations/on', { params: { date } }),
  create:  (body)     => post('/mediations', { body }),
  update:  (id, body) => put(`/mediations/${id}`, { body }),
  remove:  (id)       => del(`/mediations/${id}`),
  proceed: (id, body) => put(`/mediations/${id}/proceed`, { body }),
  updateHearing: (id, hearingId, body) => put(`/mediations/${id}/hearings/${hearingId}`, { body }),
  removeHearing: (id, hearingId)       => del(`/mediations/${id}/hearings/${hearingId}`),
  dispose: (id, outcome, disposedOn) => put(`/mediations/${id}/dispose`, { body: { outcome, ...(disposedOn ? { disposedOn } : {}) } }),
  reopen:  (id)       => put(`/mediations/${id}/reopen`),
  uploadDoc: (id, file, name) => {
    const body = new FormData()
    body.append('file', file)
    if (name) body.append('name', name)
    return postForm(`/mediations/${id}/documents`, body)
  },
  removeDoc: (id, docId) => del(`/mediations/${id}/documents/${docId}`),
}

const notifications = {
  list: (params) => get('/notifications', { params }),

  stamp: () => get('/notifications/stamp'),

  pendingImportant: () => get('/notifications/important/pending'),

  dismiss: (id) => post(`/notifications/${id}/dismiss`),

  preview: (id) => blobUrl(`/notifications/${id}/download`),

  create: (formData) => postForm('/notifications', formData),

  update: (id, formData) => putForm(`/notifications/${id}`, formData),

  remove: (id) => del(`/notifications/${id}`),
}

const whatsapp = {
  setCase: (caseId, enabled, daysBefore) =>
    put(`/whatsapp/cases/${caseId}/auto`, { body: { enabled, daysBefore } }),

  sendHearingReminder: (caseId) => post(`/whatsapp/cases/${caseId}/hearing-reminder`),
  sendPaymentReminder: (caseId) => post(`/whatsapp/cases/${caseId}/payment-reminder`),
}

const courtCalendar = {
  list: () => get('/court-calendar'),

  get: (year) => fileBlob(`/court-calendar/${year}`),

  upload: (year, formData) => postForm(`/court-calendar/${year}`, formData),

  remove: (year) => del(`/court-calendar/${year}`),
}

export const holidays = {
  list:   ()         => get('/holidays'),
  create: (body)      => post('/holidays', { body }),
  update: (id, body)  => put(`/holidays/${id}`, { body }),
  remove: (id)        => del(`/holidays/${id}`),
}

export const noHearingDates = {
  list:   ()     => get('/no-hearing-dates'),
  mark:   (date, reason) => post('/no-hearing-dates', { body: { date, reason: reason || null } }),
  unmark: (date) => del(`/no-hearing-dates/${date}`),
}

export const hearingLimits = {
  get:        ()            => get('/hearing-limits'),
  setDefault: (limit)       => put('/hearing-limits/default', { body: { limit } }),
  setForDate: (date, limit) => put(`/hearing-limits/${date}`, { body: { limit } }),
  resetDate:  (date)        => del(`/hearing-limits/${date}`),
}

export const auth = {
  login:      (body) => post('/auth/login', { body }),
  sendOtp:    (body) => post('/auth/register/send-otp', { body }),
  verifyOtp:  (body) => post('/auth/register/verify-otp', { body }),
  register:   (body) => post('/auth/register', { body }),

  googleLogin:    (body) => post('/auth/google/login',    { body }),
  googleRegister: (body) => post('/auth/google/register', { body }),
  me:       ()     => get('/auth/me'),
  updateProfile: (body) => put('/auth/me', { body }),
  deactivateAccount: (password) => post('/auth/me/deactivate', { body: { password } }),
  deleteAccount:     (password) => post('/auth/me/delete',     { body: { password } }),

  verifyTxnPin: (pin)                   => post('/auth/txn-pin/verify', { body: { pin } }),
  changeTxnPin: (currentPin, newPin)    => post('/auth/txn-pin/change', { body: { currentPin, newPin } }),
  resetTxnPin:  (password, newPin, googleIdToken) => post('/auth/txn-pin/reset',  { body: { password, newPin, googleIdToken } }),

  forgotPasswordSendOtp: (body) => post('/auth/forgot-password/send-otp', { body }),
  forgotPasswordReset:   (body) => post('/auth/forgot-password/reset',    { body }),

  setPassword: (body) => post('/auth/me/set-password', { body }),

  requestEmailChange: (body) => post('/auth/me/email/send-otp', { body }),
  confirmEmailChange: (body) => post('/auth/me/email/confirm',  { body }),

  logout: () => {
    const token = localStorage.getItem('internyay_token')
    if (!token) return Promise.resolve()
    return fetch(`${BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    }).catch(() => {})
  },

  associates:      ()   => get('/auth/associates'),
  removeAssociate: (id) => del(`/auth/associates/${id}`),
}

export const legalForms = {
  list: () => get('/legal-forms'),

  pages:      (id)                    => get(`/legal-forms/${id}/pages`),
  viewSize:   (id)                    => get(`/legal-forms/${id}/view-size`),
  fieldSpecs: (id, redetect = false)  => get(`/legal-forms/${id}/field-specs`, { params: { redetect: redetect ? 'true' : 'false' } }),
  saveFields: (id, specs)             => put(`/legal-forms/${id}/fields`, { body: specs }),
  reorder:    (ids)                   => put('/legal-forms/reorder', { body: ids }),
  pageImage:  (id, n) => blobUrl(`/legal-forms/${id}/pages/${n}/image?scale=1.6`),

  download: (id, fileName) => saveAs(`/legal-forms/${id}/download?plain=true`, fileName || `legal-form-${id}.pdf`),

  previewBlob: (id, plain = false) => blobUrl(`/legal-forms/${id}/download${plain ? '?plain=true' : ''}`),

  print: async (id) => {
    const url = await blobUrl(`/legal-forms/${id}/download?plain=true`)

    if (!canEmbedPdf()) {
      try {
        await printPages(url)
      } finally {
        URL.revokeObjectURL(url)
      }
      return
    }

    const iframe = document.createElement('iframe')
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    iframe.src = url

    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow.focus()
        iframe.contentWindow.print()
      }, 250)
    }

    document.body.appendChild(iframe)

    setTimeout(() => {
      document.body.removeChild(iframe)
      URL.revokeObjectURL(url)
    }, 60000)
  },

  upload: (formData) => postForm('/legal-forms/upload', formData),

  update: (id, formData) => putForm(`/legal-forms/${id}`, formData),

  fillBlob: (id, values) => blobUrl(`/legal-forms/${id}/fill`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values || {}),
  }),

  remove: (id) => del(`/legal-forms/${id}`),
}

const police = {
  directory: () => get('/quick-access/police/directory'),

  districts: {
    create: (body)     => post('/quick-access/police/districts', { body }),
    update: (id, body) => put(`/quick-access/police/districts/${id}`, { body }),
    remove: (id)       => del(`/quick-access/police/districts/${id}`),
  },
  subDivisions: {
    create: (body)     => post('/quick-access/police/sub-divisions', { body }),
    update: (id, body) => put(`/quick-access/police/sub-divisions/${id}`, { body }),
    remove: (id)       => del(`/quick-access/police/sub-divisions/${id}`),
  },
  stations: {
    create: (body)     => post('/quick-access/police/stations', { body }),
    update: (id, body) => put(`/quick-access/police/stations/${id}`, { body }),
    remove: (id)       => del(`/quick-access/police/stations/${id}`),
  },
  updateSettings: (body) => put('/quick-access/police/settings', { body }),
}

const quickLinks = {
  directory: () => get('/quick-access/links'),
  admin: {
    directory:     ()           => get('/admin/quick-links'),
    createGroup:   (body)       => post('/admin/quick-links/groups', { body }),
    updateGroup:   (id, body)   => put(`/admin/quick-links/groups/${id}`, { body }),
    removeGroup:   (id)         => del(`/admin/quick-links/groups/${id}`),
    reorderGroups: (ids)        => put('/admin/quick-links/groups/order', { body: { ids } }),
    createLink:    (body)       => post('/admin/quick-links/links', { body }),
    updateLink:    (id, body)   => put(`/admin/quick-links/links/${id}`, { body }),
    removeLink:    (id)         => del(`/admin/quick-links/links/${id}`),
    reorderLinks:  (groupId, ids) => put(`/admin/quick-links/groups/${groupId}/links/order`, { body: { ids } }),
  },
}

const jurisdiction = {
  drt: {
    directory: () => get('/quick-access/jurisdiction/drt'),
    create:    (body)     => post('/quick-access/jurisdiction/drt/tribunals', { body }),
    update:    (id, body) => put(`/quick-access/jurisdiction/drt/tribunals/${id}`, { body }),
    remove:    (id)       => del(`/quick-access/jurisdiction/drt/tribunals/${id}`),
  },
  consumer: {
    directory: () => get('/quick-access/jurisdiction/consumer'),
    create:    (body)     => post('/quick-access/jurisdiction/consumer/commissions', { body }),
    update:    (id, body) => put(`/quick-access/jurisdiction/consumer/commissions/${id}`, { body }),
    remove:    (id)       => del(`/quick-access/jurisdiction/consumer/commissions/${id}`),
  },
}

const admin = {
  stats: () => get('/admin/stats'),

  appLinks: {
    list: ()            => get('/admin/app-links'),
    save: (appId, body) => put(`/admin/app-links/${appId}`, { body }),
  },

  chat: {
    insights:        (days) => get('/admin/chat/insights', { params: { days } }),
    evalCases:       ()     => get('/admin/chat/eval/cases'),
    runEval:         (ids)  => post('/admin/chat/eval', { params: ids && ids.length ? { ids: ids.join(',') } : undefined }),
    evalStatus:      ()     => get('/admin/chat/eval/status'),
    cancelEval:      ()     => post('/admin/chat/eval/cancel'),
    knowledge:       ()     => get('/admin/chat/knowledge'),
    reloadKnowledge: ()     => post('/admin/chat/knowledge/reload'),
  },

  judgesOnLeave: {
    list:      (params)       => get('/admin/judges-on-leave', { params }),
    create:    (body)         => post('/admin/judges-on-leave', { body }),
    update:    (id, body)     => put(`/admin/judges-on-leave/${id}`, { body }),
    remove:    (id)           => del(`/admin/judges-on-leave/${id}`),
    setHidden: (id, hidden)   => put(`/admin/judges-on-leave/${id}/hidden`, { body: { hidden } }),
    refresh:   ()             => post('/admin/judges-on-leave/refresh'),
  },

  causeListRelay: {
    start:   (date, all = false) => post('/admin/cause-list-relay/start', { params: { date, all } }),
    refreshDate: (date)     => post('/admin/cause-list-relay/refresh-date', { params: { date } }),
    answer:  (id, captcha)  => post(`/admin/cause-list-relay/${id}/answer`, { body: { captcha } }),
    next:    ()             => post('/admin/cause-list-relay/continue'),
    skip:    (id)           => post(`/admin/cause-list-relay/${id}/skip`),
    refresh: (id)          => post(`/admin/cause-list-relay/${id}/refresh`),
    schedule: ()           => get('/admin/cause-list-relay/schedule'),
    runs:    (limit = 30)  => get('/admin/cause-list-relay/runs', { params: { limit } }),
    runAuto: (date, all = false) => post('/admin/cause-list-relay/run-auto', { params: { date, all } }),
  },

  schedulers: {
    list:   ()          => get('/admin/schedulers'),
    update: (key, body) => put(`/admin/schedulers/${key}`, { body }),
    run:    (key, body) => post(`/admin/schedulers/${key}/run`, { body }),
  },

  contactMessages: {
    list:        (status)      => get('/admin/contact-messages', { params: { status } }),
    setStatus:   (id, status)  => put(`/admin/contact-messages/${id}/status`, { body: { status } }),
    reply:       (id, body, channel = 'BOTH') => post(`/admin/contact-messages/${id}/replies`, { body: { body, channel } }),
    remove:      (id)          => del(`/admin/contact-messages/${id}`),
    attachmentBlob: (id)       => blobUrl(`/admin/contact-messages/attachments/${id}`),
  },

  plans: {
    list:   ()         => get('/admin/plans'),
    catalog: ()        => get('/admin/plans/catalog'),
    update: (id, body) => put(`/admin/plans/${id}`, { body }),
    create: (body)     => post('/admin/plans', { body }),
    remove: (id, moveTo) => del(`/admin/plans/${id}`, { params: { moveTo } }),
    migrate: (body)    => post('/admin/plans/migrate', { body }),
  },

  options: {
    list:   ()         => get('/admin/options'),
    create: (body)     => post('/admin/options', { body }),
    update: (id, body) => put(`/admin/options/${id}`, { body }),
    remove: (id)       => del(`/admin/options/${id}`),
    move:   (id, dir)  => post(`/admin/options/${id}/move`, { params: { dir } }),
    moveTo: (id, position) => post(`/admin/options/${id}/move-to`, { params: { position } }),
  },

  feeCalculator: {
    get:    ()     => get('/admin/fee-calculator'),
    save:   (body) => put('/admin/fee-calculator', { body }),
    reset:  ()     => post('/admin/fee-calculator/reset'),
  },

  loginLogs: {
    list: (params) => get('/admin/login-logs', { params }),
  },

  users: {
    list:   ()         => get('/admin/users'),
    create: (body)     => post('/admin/users', { body }),
    update: (id, body) => put(`/admin/users/${id}`, { body }),
    resetPassword: (id) => post(`/admin/users/${id}/reset-password`),
    remove: (id, password) => del(`/admin/users/${id}`, { body: { password } }),
  },
}

export const publicApi = {
  plans:     ()     => get('/public/plans'),
  options:   ()     => get('/public/options'),
  appLinks:  ()     => get('/public/app-links'),
  contact:   (body) => post('/public/contact', { body }),
}

const feeCalculator = {
  config: () => get('/fee-calculator/config'),
}

export const plansApi = {
  mine:     () => get('/plans/my'),
  features: () => get('/plans/features'),
  select:   (code, period) => post('/plans/select', { body: { code, period } }),
}

export const contact = {
  send: (body) => post('/contact', { body }),
  sendWithFiles: (data, files) => {
    const form = new FormData()
    form.append('data', new Blob([JSON.stringify(data)], { type: 'application/json' }))
    files.forEach(f => form.append('files', f))
    return postForm('/contact', form)
  },
  attachmentBlob: (id) => blobUrl(`/contact/attachments/${id}`),
  mine: ()     => get('/contact/mine'),
  unreadReplies: () => get('/contact/unread-replies'),
  markSeen: (id)    => post(`/contact/${id}/seen`),
}

function parseSseBlock(block) {
  let event = 'message'
  const data = []
  block.split('\n').forEach(line => {
    if (line.startsWith('event:')) event = line.slice(6).trim()
    else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
  })
  if (data.length === 0) return null
  try {
    return { event, data: JSON.parse(data.join('\n')) }
  } catch {
    return null
  }
}

async function streamChat(messages, conversationId, on, signal) {
  const token = localStorage.getItem('internyay_token')
  const headers = { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...CLIENT_HEADERS, ...authHeaders() }

  const res = await http(`${BASE_URL}/chat/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ messages, conversationId: conversationId ?? null }),
    signal,
  })

  const renewed = token && res.headers.get('X-Refreshed-Token')
  if (renewed) replaceToken(token, renewed)

  if (!res.ok) {
    if (res.status === 401 && token && !sessionEnding) {
      sessionEnding = true
      forgetAccountByToken(token)
      localStorage.removeItem('internyay_token')
      localStorage.removeItem('internyay_user')
      try { sessionStorage.setItem('internyay_notice', MESSAGES.session) } catch {}
      window.location.reload()
    }
    const error = await res.json().catch(() => ({}))
    throw makeApiError(res.status, error.message, { signedIn: !!token })
  }

  if (!res.body || !res.body.getReader) {
    const result = await rawRequest('POST', '/chat', { body: { messages, conversationId: conversationId ?? null } })
    on('done', result)
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false

  const dispatch = block => {
    const parsed = parseSseBlock(block)
    if (!parsed) return
    if (parsed.event === 'done' || parsed.event === 'error') finished = true
    on(parsed.event, parsed.data)
  }

  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
      let cut = buffer.indexOf('\n\n')
      while (cut >= 0) {
        dispatch(buffer.slice(0, cut))
        buffer = buffer.slice(cut + 2)
        cut = buffer.indexOf('\n\n')
      }
    }
    if (buffer.trim()) dispatch(buffer)
  } catch (e) {
    if (signal?.aborted) return
    throw makeNetworkError(e)
  }

  if (!finished && !signal?.aborted) throw new ApiError(MESSAGES.server, { status: 0 })
}

const chat = {
  status: ()         => get('/chat/status'),
  stream: streamChat,
  brief:  () => get('/chat/brief'),
  feedback: (messageId, rating) => post(`/chat/messages/${messageId}/feedback`, { body: { rating, note: null } }),
  confirmAction: id => post(`/chat/actions/${id}/confirm`),
  cancelAction:  id => post(`/chat/actions/${id}/cancel`),
  conversations:      ()   => get('/chat/conversations'),
  conversation:       (id) => get(`/chat/conversations/${id}`),
  deleteConversation: (id) => del(`/chat/conversations/${id}`),
  clearAll:           ()   => del('/chat/conversations'),
  addToHistory: (messages, conversationId) => post('/chat/history', { body: { messages, conversationId: conversationId ?? null } }),
}

const captcha = {
  answer:  (id, text) => post(`/captcha/${id}/answer`, { body: { captcha: text } }),
  refresh: (id)       => post(`/captcha/${id}/refresh`),
  cancel:  (id)       => post(`/captcha/${id}/cancel`),
}

startServerSync(() => get('/in-flight'))

const corporate = {
  advocates:      ()                 => get('/corporate/manage/advocates'),
  createAdvocate: (body)             => post('/corporate/manage/advocates', { body }),
  setActive:      (id, active)       => put(`/corporate/manage/advocates/${id}/active`, { body: { active } }),
  resetPassword:  (id, password)     => put(`/corporate/manage/advocates/${id}/password`, { body: { password } }),
  allot: (advocateId, files, skipClosed = true) => {
    const fd = new FormData()
    fd.append('advocateId', advocateId)
    fd.append('skipClosed', skipClosed ? 'true' : 'false')
    files.forEach(f => fd.append('files', f))
    return postForm('/corporate/manage/allot', fd)
  },
  allotments:     (params)           => get('/corporate/manage/allotments', { params }),
  reassign:       (id, advocateId)   => put(`/corporate/manage/allotments/${id}/advocate`, { body: { advocateId } }),
  remove:         (id)               => del(`/corporate/manage/allotments/${id}`),
  mine:           ()                 => get('/corporate/mine'),
  downloadSheet:  (id, fileName)     => saveAs(`/corporate/manage/sheet/${id}`, fileName),
}

const api = { causeSearch, caseSearch, corporate, captcha, publicApi, contact, chat, courts, courtPreferences, quickAccess, police, quickLinks, jurisdiction, judgesList, judgeProfiles, districtPdfs, bailRoster, dutyMagistrate, cases, hearings, miscApplications, mediations, notifications, whatsapp, courtCalendar, holidays, auth, legalForms, admin, officeExpenses, attendance, feeCalculator }
export default api