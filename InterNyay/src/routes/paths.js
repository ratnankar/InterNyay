export const NAV_IDS = [
  'dashboard', 'cases', 'ecourts', 'clients', 'transactions', 'expenses', 'attendance', 'notifications',
  'documents', 'miscapps', 'forms', 'todos', 'calculator', 'quickaccess', 'judgeleave', 'contact', 'profile', 'myplan', 'corporate', 'allotted',
]

export const NAV_SLUGS = { quickaccess: 'quick-access', judgeleave: 'judges-on-leave', myplan: 'my-plan', miscapps: 'misc-applications', allotted: 'allotted-cases' }
const SLUG_TO_NAV = Object.fromEntries(Object.entries(NAV_SLUGS).map(([id, slug]) => [slug, id]))

export const HOME_PATH = '/dashboard'
export const ADMIN_PATH = '/admin'

export const AUTH_PATHS = { login: '/login', register: '/register', forgot: '/forgot-password' }
export const CORPORATE_AUTH_PATHS = { login: '/corporate-login', register: '/corporate-register', forgot: '/corporate-forgot-password' }

const clean = pathname => String(pathname || '/').replace(/\/+$/, '').toLowerCase() || '/'

export const isAdminPath = pathname => /^\/admin(\/|$)/.test(clean(pathname))

export function isPublicPath(pathname) {
  const p = clean(pathname)
  return p === '/' || p === '/home' || Object.values(AUTH_PATHS).includes(p) || Object.values(CORPORATE_AUTH_PATHS).includes(p)
}

export const isCorporatePath = pathname => Object.values(CORPORATE_AUTH_PATHS).includes(clean(pathname))

export function authTabFromPath(pathname) {
  const p = clean(pathname)
  if (p === AUTH_PATHS.register || p === CORPORATE_AUTH_PATHS.register) return 'register'
  if (p === AUTH_PATHS.forgot || p === CORPORATE_AUTH_PATHS.forgot) return 'forgot'
  return 'login'
}

export function parseNavPath(pathname) {
  const [seg = '', second = ''] = clean(pathname).replace(/^\/+/, '').split('/')
  if (seg === 'admin') return { nav: second === 'profile' ? 'profile' : 'admin', detail: null }
  const nav = SLUG_TO_NAV[seg] || (NAV_IDS.includes(seg) && !NAV_SLUGS[seg] ? seg : '')
  let detail = null
  const rawId = String(pathname || '').replace(/^\/+|\/+$/g, '').split('/')[1]
  if (rawId && (nav === 'cases' || nav === 'clients')) {
    try { detail = decodeURIComponent(rawId) } catch { detail = rawId }
  }
  return { nav, detail }
}

let lastAdminTab = 'overview'
export function rememberAdminTab(tabId) { lastAdminTab = tabId || 'overview' }

export function navToPath(id, onAdmin = false) {
  if (id === 'admin') return adminTabPath(lastAdminTab)
  if (id === 'profile' && onAdmin) return `${ADMIN_PATH}/profile`
  return NAV_IDS.includes(id) ? `/${NAV_SLUGS[id] || id}` : HOME_PATH
}

export function adminTabPath(tabId) {
  return !tabId || tabId === 'overview' ? ADMIN_PATH : `${ADMIN_PATH}/${encodeURIComponent(tabId)}`
}

export function fillFormPath(formId, caseId) {
  const qs = caseId ? `?caseId=${encodeURIComponent(caseId)}` : ''
  return `/forms/fill/${encodeURIComponent(formId)}${qs}`
}

export function destinationAfterLogin(from, role) {
  if (String(role || '').toUpperCase() === 'ADMIN') return ADMIN_PATH
  if (from?.pathname && !isPublicPath(from.pathname) && !isAdminPath(from.pathname)) {
    return `${from.pathname}${from.search || ''}${from.hash || ''}`
  }
  return HOME_PATH
}
