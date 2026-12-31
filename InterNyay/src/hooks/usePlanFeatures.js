import { useEffect, useState } from 'react'
import { plansApi } from '../services/api'
import { useApp } from '../context/AppContext'
import { onLiveRefresh } from '../utils/liveRefresh'

export default function usePlanFeatures() {
  const { loggedIn, currentUser, isAdmin } = useApp()
  const [keys, setKeys] = useState(null)
  const who = `${currentUser?.id ?? currentUser?.email ?? ''}:${currentUser?.planCode ?? ''}`
  useEffect(() => {
    if (!loggedIn || isAdmin) { setKeys(null); return }
    let cancelled = false
    plansApi.features().then(k => { if (!cancelled) setKeys(k) }).catch(() => { if (!cancelled) setKeys(null) })
    return () => { cancelled = true }
  }, [loggedIn, isAdmin, who])
  useEffect(() => {
    if (!loggedIn || isAdmin) return undefined
    return onLiveRefresh(() => { plansApi.features().then(k => setKeys(k)).catch(() => {}) })
  }, [loggedIn, isAdmin])
  return { keys, can: key => keys == null || keys.includes(key) }
}
