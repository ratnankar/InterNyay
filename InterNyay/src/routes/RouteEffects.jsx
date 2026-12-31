import { useEffect, useLayoutEffect } from 'react'
import { useLocation, useMatches } from 'react-router-dom'

const DEFAULT_TITLE = 'InterNyay — Practice Management Software for Delhi Advocates'

export function RouteTitle() {
  const matches = useMatches()
  const handle = matches.length ? matches[matches.length - 1].handle : null
  const title = handle?.title
  const keep = !!handle?.keepTitle
  useEffect(() => {
    if (keep) return
    document.title = title ? `${title} · InterNyay` : DEFAULT_TITLE
  }, [title, keep])
  return null
}

export function ScrollToTop() {
  const { pathname } = useLocation()
  const section = pathname.split('/')[1] || ''
  useEffect(() => {
    window.scrollTo(0, 0)
    document.querySelector('.app-main')?.scrollTo?.({ top: 0, left: 0, behavior: 'instant' })
  }, [section])
  return null
}

export function HomeClass() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('not-home', pathname.replace(/\/+$/, '') !== '')
  }, [pathname])
  return null
}
