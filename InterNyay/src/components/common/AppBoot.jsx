import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { BOTTOM_LEFT, BOTTOM_RIGHT } from '../../constants/bottomNav'
import { applyTheme, getTheme } from '../../utils/theme'
import { isAdminPath, isPublicPath, parseNavPath } from '../../routes/paths'
import BrandMark, { BrandLogo } from './BrandMark'
import Icon from './Icon'
import PageSkeleton from './PageSkeleton'
import { Bar } from './Skeletons'
import '../../styles/layout/bottom-nav.css'
import '../../styles/layout/sidebar-groups.css'

const BOTTOM_IDS = [...BOTTOM_LEFT, ...BOTTOM_RIGHT].map(item => item.id)
const NAV_ROWS = Array.from({ length: 13 }, (_, i) => i)

function hasSession() {
  try {
    return !!localStorage.getItem('internyay_token')
  } catch {
    return false
  }
}

function BottomPill({ items, current, more = false }) {
  return (
    <div className="bottom-nav__pill">
      {items.map(({ id, icon }) => (
        <span key={id} className="bottom-nav__item" aria-current={current === id ? 'page' : undefined}>
          <span className="bottom-nav__icon"><Icon name={icon} /></span>
        </span>
      ))}
      {more && <span className="bottom-nav__item" aria-current={current && !BOTTOM_IDS.includes(current) ? 'page' : undefined}><span className="bottom-nav__icon">⋯</span></span>}
    </div>
  )
}

function BootFrame({ pathname }) {
  const admin = isAdminPath(pathname)
  const { nav } = parseNavPath(pathname)
  useLayoutEffect(() => {
    applyTheme(getTheme())
    return () => applyTheme('light')
  }, [])
  return (
    <div className="app-shell app-boot">
      <div className="topbar" aria-hidden="true">
        <span className="topbar__brand"><BrandLogo size="sm" tagline={false} /></span>
        {!admin && <span className="topbar__bell"><Icon name="bell" /></span>}
      </div>
      <div className="sidebar" aria-hidden="true">
        <div className="sidebar__brand">
          <span className="sidebar__brand-row">
            <BrandMark size="md" className="sidebar__brand-collapsed" />
            <BrandLogo size="side" className="sidebar__brand-name" />
          </span>
        </div>
        <div className="sidebar__nav">
          {NAV_ROWS.map(i => <span key={i} className="nav-item"><span className="nav-item__icon"><i className="sk-box" /></span><span className="nav-item__label"><Bar w={99} className={i % 3 ? 'sk-bar--court' : 'sk-bar--name'} /></span></span>)}
        </div>
        <div className="sidebar__user">
          <span className="sidebar__user-row sk-user"><i className="sk-box sk-box--round" /><span className="sidebar__user-text"><Bar w={99} className="sk-bar--court" /></span></span>
        </div>
      </div>
      <main className={`app-main${admin ? '' : ' app-main--chat'}`}><PageSkeleton /></main>
      {!admin && (
        <div className="bottom-nav" aria-hidden="true">
          <BottomPill items={BOTTOM_LEFT} current={nav} />
          <BottomPill items={BOTTOM_RIGHT} current={nav} more />
        </div>
      )}
    </div>
  )
}

export default function AppBoot() {
  const { pathname } = useLocation()
  if (!hasSession() || isPublicPath(pathname) || pathname.startsWith('/forms/fill')) {
    return <div className="route-loading" role="status" aria-label="Loading" />
  }
  return <BootFrame pathname={pathname} />
}
