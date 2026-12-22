import { useEffect, useState } from 'react'
import api from '../services/api'
import { onLiveRefresh } from '../utils/liveRefresh'

export default function useMediationsOn(dateKey) {
  const [result, setResult] = useState({ dateKey: null, rows: [] })

  useEffect(() => {
    let cancelled = false
    const load = quiet => api.mediations.onDate(dateKey)
      .then(rows => { if (!cancelled) setResult({ dateKey, rows: Array.isArray(rows) ? rows : [] }) })
      .catch(() => { if (!cancelled && !quiet) setResult({ dateKey, rows: [] }) })
    load(false)
    const stopLive = onLiveRefresh(() => { load(true) })
    return () => { cancelled = true; stopLive() }
  }, [dateKey])

  return result.dateKey === dateKey ? result.rows : []
}
