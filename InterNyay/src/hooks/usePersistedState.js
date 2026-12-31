import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'

function readStored(storageKey, initial, allowed) {
  try {
    const raw = localStorage.getItem(storageKey)
    if (raw === null) return initial
    const value = JSON.parse(raw)
    if (typeof allowed === 'function') return allowed(value) ? value : initial
    return !allowed || allowed.includes(value) ? value : initial
  } catch {
    return initial
  }
}

export default function usePersistedState(name, initial, allowed) {
  const { currentUser } = useApp()
  const storageKey = `internyay_pref_${currentUser?.id ?? 'guest'}_${name}`
  const [value, setValue] = useState(() => readStored(storageKey, initial, allowed))

  const latest = useRef({ initial, allowed })
  latest.current = { initial, allowed }

  const loadedKey = useRef(storageKey)
  useEffect(() => {
    if (loadedKey.current === storageKey) return
    loadedKey.current = storageKey
    setValue(readStored(storageKey, latest.current.initial, latest.current.allowed))
  }, [storageKey])

  useEffect(() => {
    if (loadedKey.current !== storageKey) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(value))
    } catch {}
  }, [storageKey, value])

  useEffect(() => {
    const onStorage = e => {
      if (e.key !== storageKey || e.newValue === null) return
      setValue(readStored(storageKey, latest.current.initial, latest.current.allowed))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [storageKey])

  const reset = useCallback(() => setValue(latest.current.initial), [])

  return [value, setValue, reset]
}
