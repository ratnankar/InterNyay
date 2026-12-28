import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import { formatDate } from '../utils/dateUtils'
import { isMiscOnlyHearing } from '../components/misc/miscUtils'

const cache = new Map()

// before: when given (the date of the hearing being viewed), the last hearing is the latest one strictly before that date;
// otherwise it is the latest one up to today
export default function useLastHearingDate(caseId, enabled = true, before = '') {
  const { hearingsVersion } = useApp()
  const key = `${caseId}|${before}`
  const [loaded, setLoaded] = useState({ key: '', date: '' })

  useEffect(() => {
    if (!enabled || !caseId) return undefined

    let cancelled = false
    const today = formatDate(new Date())
    const inPast = before ? (d => d < before) : (d => d <= today)

    api.cases.hearings(caseId)
      .then(rows => {
        if (cancelled) return
        const dates = (Array.isArray(rows) ? rows : [])
          .filter(h => h?.date && !isMiscOnlyHearing(h) && inPast(h.date))
          .map(h => h.date)
          .sort()
        const date = dates.length ? dates[dates.length - 1] : ''
        cache.set(key, date)
        setLoaded({ key, date })
      })
      .catch(() => { if (!cancelled) setLoaded({ key, date: cache.get(key) ?? '' }) })

    return () => { cancelled = true }
  }, [caseId, enabled, before, key, hearingsVersion])

  if (!enabled || !caseId) return ''
  return loaded.key === key ? loaded.date : cache.get(key)
}
