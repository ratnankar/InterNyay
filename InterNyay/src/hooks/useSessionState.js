import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { sessionStore } from '../utils/sessionStore'

export default function useSessionState(name, initial) {
  const { currentUser } = useApp()
  const key = `${currentUser?.id ?? 'guest'}:${name}`
  const [value, setValue] = useState(() => (sessionStore.has(key) ? sessionStore.get(key) : initial))

  const loadedKey = useRef(key)
  useEffect(() => {
    if (loadedKey.current === key) return
    loadedKey.current = key
    setValue(sessionStore.has(key) ? sessionStore.get(key) : initial)
  }, [key])

  useEffect(() => {
    if (loadedKey.current !== key) return
    sessionStore.set(key, value)
  }, [key, value])

  return [value, setValue]
}
