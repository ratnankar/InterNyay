import { useCallback, useEffect, useState } from 'react'
import api from '../services/api'
import { getErrorMessage } from '../utils/errorMessages'
import { onLiveRefresh } from '../utils/liveRefresh'

export function createDirectoryHook(fetcher, fallbackMessage) {
  let cache = null
  const subscribers = new Set()

  const publish = directory => {
    cache = directory
    subscribers.forEach(fn => fn(directory))
  }

  function useDirectory() {
    const [directory, setDirectory] = useState(cache)
    const [loading, setLoading] = useState(!cache)
    const [error, setError] = useState('')

    const reload = useCallback(async () => {
      setError('')
      try {
        publish(await fetcher())
      } catch (e) {
        setError(getErrorMessage(e, fallbackMessage))
      } finally {
        setLoading(false)
      }
    }, [])

    useEffect(() => {
      subscribers.add(setDirectory)
      reload()
      const stopLive = onLiveRefresh(() => { fetcher().then(publish).catch(() => {}) })
      return () => { subscribers.delete(setDirectory); stopLive() }
    }, [reload])

    return { directory, loading, error, reload }
  }

  useDirectory.publish = publish

  return useDirectory
}

export const useDrtJurisdiction = createDirectoryHook(
  () => api.jurisdiction.drt.directory(),
  'Could not load DRT jurisdiction'
)

export const useConsumerJurisdiction = createDirectoryHook(
  () => api.jurisdiction.consumer.directory(),
  'Could not load consumer commission jurisdiction'
)
