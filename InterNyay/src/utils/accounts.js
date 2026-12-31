const LIST_KEY  = 'internyay_accounts'
const TOKEN_KEY = 'internyay_token'
const USER_KEY  = 'internyay_user'

function idOf(user) {
  return String(user?.id ?? String(user?.email || '').toLowerCase())
}

function isAdminUser(user) {
  return String(user?.role || '').toUpperCase() === 'ADMIN'
}

export function getAccounts() {
  try {
    const list = JSON.parse(localStorage.getItem(LIST_KEY) || '[]')
    return Array.isArray(list) ? list.filter(a => a && a.id && a.token) : []
  } catch {
    return []
  }
}

function saveAccounts(list) {
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)) } catch {}
}

export function rememberAccount(token, user) {
  if (!token || !user || isAdminUser(user)) return
  const id = idOf(user)
  if (!id) return

  const list = getAccounts().filter(a => a.id !== id)
  list.push({ id, token, user })
  saveAccounts(list)
}

export function syncActiveAccount(user) {
  const token = localStorage.getItem(TOKEN_KEY)
  if (!token || !user || isAdminUser(user)) return
  rememberAccount(token, user)
}

export function forgetAccountByToken(token) {
  if (!token) return
  saveAccounts(getAccounts().filter(a => a.token !== token))
}

export function replaceToken(oldToken, newToken) {
  if (!oldToken || !newToken || oldToken === newToken) return
  try {
    if (localStorage.getItem(TOKEN_KEY) === oldToken) localStorage.setItem(TOKEN_KEY, newToken)
  } catch {}
  saveAccounts(getAccounts().map(a => (a.token === oldToken ? { ...a, token: newToken } : a)))
}

export function activateAccount(id) {
  const account = getAccounts().find(a => a.id === id)
  if (!account) return false

  try {
    localStorage.setItem(TOKEN_KEY, account.token)
    localStorage.setItem(USER_KEY, JSON.stringify(account.user || {}))
  } catch {
    return false
  }
  return true
}

export const accountIdOf = idOf
