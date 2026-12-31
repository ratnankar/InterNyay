import { useCallback, useEffect, useRef, useState } from 'react'
import api from '../services/api'
import usePersistedState from './usePersistedState'
import { NOTIFICATION_SOURCES } from '../constants/notifications'
import { getErrorMessage } from '../utils/errorMessages'

const POLL_MS = 5_000

export default function useNotifications() {
  const [source, setSource] = usePersistedState('notifications_source', 'All', NOTIFICATION_SOURCES)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const stampRef = useRef(null)
  const requestRef = useRef(0)

  const load = useCallback(async ({ silent = false, knownStamp } = {}) => {
    const requestId = ++requestRef.current
    if (!silent) {
      setLoading(true)
      setError('')
    }
    try {
      if (knownStamp !== undefined) {
        stampRef.current = knownStamp
      } else {
        try {
          stampRef.current = (await api.notifications.stamp())?.stamp ?? null
        } catch {
          stampRef.current = null
        }
      }

      const data = await api.notifications.list(
        source === 'All' ? undefined : { source }
      )
      if (requestId !== requestRef.current) return
      setItems(Array.isArray(data) ? data : [])
      setError('')
    } catch (err) {
      if (requestId !== requestRef.current) return
      stampRef.current = null
      if (!silent) {
        setItems([])
        setError(getErrorMessage(err, 'Could not load notifications.'))
      }
    } finally {
      if (requestId === requestRef.current) setLoading(false)
    }
  }, [source])

  const refetch = useCallback(() => load(), [load])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    let cancelled = false

    const check = async () => {
      if (document.hidden) return
      try {
        const stamp = (await api.notifications.stamp())?.stamp ?? null
        if (cancelled || stamp === null) return
        if (stamp !== stampRef.current) load({ silent: true, knownStamp: stamp })
      } catch {}
    }

    const timer = setInterval(check, POLL_MS)
    const onVisible = () => { if (!document.hidden) check() }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load])

  return { source, setSource, items, loading, error, refetch }
}
