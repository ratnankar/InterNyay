import { useCallback, useEffect, useState } from 'react'
import { getTheme, saveTheme } from '../utils/theme'

// Current theme ('light' or 'dark') and a toggle. Several components can use it at once and stay in step,
// also across browser tabs.
const listeners = new Set()

export function useTheme() {
  const [theme, setTheme] = useState(getTheme)

  useEffect(() => {
    listeners.add(setTheme)
    const onStorage = e => { if (e.key === 'internyay_theme') setTheme(getTheme()) }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(setTheme)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const toggle = useCallback(() => {
    const next = getTheme() === 'dark' ? 'light' : 'dark'
    saveTheme(next)
    listeners.forEach(fn => fn(next))
  }, [])

  return [theme, toggle]
}
