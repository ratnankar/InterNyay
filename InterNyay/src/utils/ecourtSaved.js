const LISTS = 'ecs.'
const RESULTS = 'ecs.saved.'
const LIST_LIFE = 24 * 60 * 60 * 1000
const RESULT_LIFE = 7 * 24 * 60 * 60 * 1000
const MAX_RESULTS = 30

function read(key, life) {
  try {
    const hit = JSON.parse(localStorage.getItem(key))
    return hit && Date.now() - hit.at < life ? hit : null
  } catch { return null }
}

export const savedList = name => read(LISTS + name, LIST_LIFE)?.rows || null

export function saveList(name, rows) {
  try { if (rows.length) localStorage.setItem(LISTS + name, JSON.stringify({ at: Date.now(), rows })) } catch {}
}

const resultKey = (user, name) => `${RESULTS}${user ?? 'guest'}.${name}`

const resultKeys = () => Object.keys(localStorage).filter(k => k.startsWith(RESULTS))

export function savedResult(user, name) {
  const hit = read(resultKey(user, name), RESULT_LIFE)
  return hit ? { ...hit.data, savedAt: hit.at } : null
}

export function saveResult(user, name, data) {
  try {
    const key = resultKey(user, name)
    localStorage.removeItem(key)
    const others = resultKeys()
      .map(k => ({ k, at: read(k, RESULT_LIFE)?.at || 0 }))
      .sort((a, b) => b.at - a.at)
    others.slice(MAX_RESULTS - 1).forEach(o => localStorage.removeItem(o.k))
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }))
  } catch {}
}

export function recentCases(user, limit = 6) {
  try {
    const start = resultKey(user, 'cnr.')
    return resultKeys()
      .filter(k => k.startsWith(start))
      .map(k => read(k, RESULT_LIFE))
      .filter(hit => hit?.data?.detail?.cnr)
      .sort((a, b) => b.at - a.at)
      .slice(0, limit)
      .map(hit => hit.data.detail)
  } catch { return [] }
}

export function recentSaved(user, prefix, limit = 5) {
  try {
    const start = resultKey(user, prefix)
    return resultKeys()
      .filter(k => k.startsWith(start))
      .map(k => read(k, RESULT_LIFE))
      .filter(hit => hit?.data?.query)
      .sort((a, b) => b.at - a.at)
      .slice(0, limit)
      .map(hit => hit.data)
  } catch { return [] }
}

export function dropResult(user, name) {
  try { localStorage.removeItem(resultKey(user, name)) } catch {}
}

export function clearSavedResults() {
  try { resultKeys().forEach(k => localStorage.removeItem(k)) } catch {}
}
