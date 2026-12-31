import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import { onLiveRefresh } from '../utils/liveRefresh'

export default function useMiscHearingsOn(dateKey) {
  const { hearingsVersion } = useApp()
  const [apps, setApps] = useState([])

  useEffect(() => {
    let cancelled = false
    const load = quiet => api.miscApplications.onDate(dateKey)
      .then(rows => { if (!cancelled) setApps(Array.isArray(rows) ? rows : []) })
      .catch(() => { if (!cancelled && !quiet) setApps([]) })
    load(false)
    const stopLive = onLiveRefresh(() => { load(true) })
    return () => { cancelled = true; stopLive() }
  }, [dateKey, hearingsVersion])

  return apps
}
