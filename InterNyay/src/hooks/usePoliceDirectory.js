import { useCallback, useEffect, useState } from 'react'
import api from '../services/api'
import { getErrorMessage } from '../utils/errorMessages'
import { onLiveRefresh } from '../utils/liveRefresh'

let cache = null
const subscribers = new Set()

function publish(directory) {
  cache = directory
  subscribers.forEach(fn => fn(directory))
}

export function setPoliceDirectory(directory) {
  publish(directory)
}

export default function usePoliceDirectory() {
  const [directory, setDirectory] = useState(cache)
  const [loading,   setLoading]   = useState(!cache)
  const [error,     setError]     = useState('')

  const reload = useCallback(async () => {
    setError('')
    try {
      publish(await api.police.directory())
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load the police directory'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    subscribers.add(setDirectory)
    reload()
    const stopLive = onLiveRefresh(() => { api.police.directory().then(publish).catch(() => {}) })
    return () => { subscribers.delete(setDirectory); stopLive() }
  }, [reload])

  return { directory, loading, error, reload }
}
