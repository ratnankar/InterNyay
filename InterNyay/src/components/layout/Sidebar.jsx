import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'

import BrandMark, { BrandLogo } from '../common/BrandMark'
import Icon from '../common/Icon'
import usePlanFeatures from '../../hooks/usePlanFeatures'
import { useTheme } from '../../hooks/useTheme'
import { preloadPage } from '../../routes/lazy'
import { getAccounts, accountIdOf } from '../../utils/accounts'
import FitLabel from '../common/FitLabel'
import { MISC_APP_NAME } from '../../constants/data'
import { ADMIN_PATH, HOME_PATH, navToPath } from '../../routes/paths'
import '../../styles/layout/bottom-nav.css'
import '../../styles/layout/sidebar-groups.css'

// Menu items that depend on a plan feature (hidden if the plan doesn't include it)
const NAV_FEATURE = {
  transactions: 'transactions',
  expenses:     'office_expenses',
  documents:    'documents',
  miscapps:     'documents',
  forms:        'legal_forms',
  calculator:   'court_fee_calculator',
}
// Menu shown to advocates and associates (id matches the page name in AppContext); Contact Us lives in the account pop-up
const NAV_ITEMS = [
  // Only a corporate account on the Corporate plan sees this; it sits first because it is that account's main workspace
  { id: 'corporate',    icon: 'folders',  label: 'Corporate Hub' },
  { id: 'dashboard',    icon: 'bank',  label: 'Dashboard' },
  { id: 'cases',        icon: 'folder',  label: 'Cases', group: 'Practice' },
  { id: 'allotted',     icon: 'file',  label: 'Allotted Cases', group: 'Practice' },
  { id: 'ecourts',      icon: 'search',  label: 'eCourts Search', group: 'Practice' },
  { id: 'clients',      icon: 'user',  label: 'Clients', group: 'Practice' },
  { id: 'miscapps',     icon: 'folders',  label: MISC_APP_NAME.full, shortLabel: MISC_APP_NAME.short, group: 'Practice' },
  { id: 'judgeleave',   icon: 'beach',  label: 'Judges on Leave', group: 'Practice' },
  { id: 'transactions', icon: 'money',  label: 'Transactions', group: 'Office' },
  { id: 'expenses',     icon: 'receipt',  label: 'Expenses', group: 'Office' },
  { id: 'attendance',   icon: 'calendar',  label: 'Attendance', group: 'Office' },
  { id: 'todos',        icon: 'checklist',  label: 'To-Do List', group: 'Office' },
  { id: 'documents',    icon: 'file',  label: 'Documents', group: 'Tools' },
  { id: 'forms',        icon: 'clipboard',  label: 'Legal Forms', group: 'Tools' },
  { id: 'calculator',   icon: 'calculator',  label: 'Fee Calculator', group: 'Tools' },
  { id: 'quickaccess',  icon: 'bolt',  label: 'Quick Access', group: 'Tools' },
]

// Floating bottom bar on small screens: two pills of icon buttons (left: home, cases, to-do; right: eCourts, quick access, More).
// The More button opens the existing drawer for all other pages.
const BOTTOM_LEFT = [
  { id: 'dashboard', icon: 'bank', label: 'Dashboard' },
  { id: 'cases', icon: 'folder', label: 'Cases' },
  { id: 'todos', icon: 'checklist', label: 'To-Do List' },
]
const BOTTOM_RIGHT = [
  { id: 'ecourts', icon: 'search', label: 'eCourts Search' },
  { id: 'quickaccess', icon: 'bolt', label: 'Quick Access' },
]
const BOTTOM_ITEMS = [...BOTTOM_LEFT, ...BOTTOM_RIGHT]

// Admins only see the admin console
const ADMIN_NAV_ITEMS = [
  { id: 'admin', icon: 'shield', label: 'Admin Console' },
]

// Profile photo, or the default person avatar if there is no photo or it fails to load
function Avatar({ picture }) {
  // Switch to the default avatar if the image can't be loaded
  const [failed, setFailed] = useState(false)

  if (picture && !failed) {
    return (
      <div className="sidebar__avatar sidebar__avatar--photo">
        <img src={picture} alt="" onError={() => setFailed(true)} />
      </div>
    )
  }

  return <div className="sidebar__avatar"><Icon name="user" /></div>
}

// Where the bottom bar's circle was last, kept here so it survives the sidebar remounting
let lastCircleX = null
let lastCirclePill = null

// Left navigation menu (becomes a slide-in drawer on small screens) with the user block and sign out button
export default function Sidebar() {
  const { activeNav, setActiveNav, currentUser, handleLogout, switchAccount, addAccount, isAdmin, isAssociate } = useApp()
  // Whether the drawer is open on small screens
  const [menuOpen, setMenuOpen] = useState(false)
  // Tablets held sideways show the sidebar as an icon rail; this widens it to show the labels (see tablet-polish.css)
  const [railOpen, setRailOpen] = useState(false)
  const [theme, toggleTheme] = useTheme()

  // The clicked item lights up at once, before its page has been drawn (a long list such as Cases takes a moment)
  const [pendingNav, setPendingNav] = useState(null)
  useLayoutEffect(() => { setPendingNav(null) }, [activeNav])
  const shownNav = pendingNav || activeNav

  // Slide the navy circle from the previous bottom bar icon to the newly selected one
  const bottomNavRef = useRef(null)
  useLayoutEffect(() => {
    const nav = bottomNavRef.current
    const target = nav?.querySelector('.bottom-nav__item[aria-current="page"]')
    if (!target) return undefined
    const to = target.getBoundingClientRect()
    if (!to.width) return undefined
    const from = lastCircleX
    lastCircleX = to.left
    // Slide only within one group; moving to the other group just switches
    const pill = [...nav.querySelectorAll('.bottom-nav__pill')].indexOf(target.parentElement)
    const samePill = pill === lastCirclePill
    lastCirclePill = pill
    if (from === null || !samePill || from === to.left || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined

    // A copy of the selected button travels across; the real one stays hidden until it arrives
    const base = nav.getBoundingClientRect()
    const circle = target.cloneNode(true)
    circle.setAttribute('aria-hidden', 'true')
    circle.tabIndex = -1
    Object.assign(circle.style, {
      position: 'absolute', left: `${to.left - base.left - nav.clientLeft}px`, top: `${to.top - base.top - nav.clientTop}px`,
      width: `${to.width}px`, height: `${to.height}px`, margin: '0', zIndex: '2', pointerEvents: 'none',
    })
    nav.appendChild(circle)
    target.style.visibility = 'hidden'
    const done = () => { circle.remove(); target.style.visibility = '' }
    const slide = circle.animate(
      [{ transform: `translateX(${from - to.left}px)` }, { transform: 'translateX(0)' }],
      { duration: 320, easing: 'cubic-bezier(.3, .8, .3, 1)' },
    )
    slide.onfinish = done
    return () => { slide.cancel(); done() }
  }, [shownNav])

  // Sign-out confirmation dialog (built into the sidebar so it always shows on the app UI)
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const signOutCancelRef = useRef(null)
  useEffect(() => {
    if (!confirmSignOut) return undefined
    signOutCancelRef.current?.focus()
    const onKey = e => {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); setConfirmSignOut(false) }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [confirmSignOut])

  // Whether the account pop-up (Profile, My Plan, Contact Us) above the user row is open
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef(null)
  // Close the user menu when clicking outside it or pressing Escape
  useEffect(() => {
    if (!userMenuOpen) return undefined
    // Close the user menu on an outside click or Escape
    const onDown = e => { if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setUserMenuOpen(false) }
    const onKey = e => { if (e.key === 'Escape') setUserMenuOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [userMenuOpen])

  // Close the drawer with Escape and prevent background scrolling while it is open.
  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = e => { if (e.key === 'Escape') setMenuOpen(false) }
    // Lock <html>, not <body>: phones give html and body `overflow-x: clip`, so hiding body overflow turned body into
    // its own screen-high box, which jumped the page to the top and left everything below the first screen blank
    const root = document.documentElement
    const prevOverflow = root.style.overflow
    document.addEventListener('keydown', onKey)
    root.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      root.style.overflow = prevOverflow
    }
  }, [menuOpen])

  // Swipe left on the drawer to close it.
  const swipeStartX = useRef(null)
  const onDrawerTouchStart = e => { swipeStartX.current = e.touches[0].clientX }
  const onDrawerTouchEnd = e => {
    if (swipeStartX.current !== null && e.changedTouches[0].clientX - swipeStartX.current < -60) setMenuOpen(false)
    swipeStartX.current = null
  }

  // Swipe gestures anywhere on the page: swipe right from the left edge (or from the icon rail) to open the menu, swipe left to close it.
  // Tablets held sideways expand the icon rail; phones and portrait tablets open the drawer.
  useEffect(() => {
    const EDGE = 32          // px from the left edge where an opening swipe may start
    const RAIL = 72          // the icon rail is 4.5rem wide
    const MIN_DX = 60        // distance that counts as a swipe
    const tablet = window.matchMedia('(min-width: 861px) and (max-width: 1199px)')
    const small  = window.matchMedia('(max-width: 860px)')
    // Rows that scroll sideways, text fields and sliders keep their own swipe
    const OWN_SWIPE = '[data-hscroll], .qa-filter-row, .contact-filters, .ecs-modes, .import-chips, .import-filters, .txn-period__chips, .misc-subfilters, .case-filters, .status-tiles, .todo-sidebar__nav, .admin__tabs, .admin__subtabs, .calendar, input, textarea, select, [role="slider"], .qa-table-wrap, .admin__table-wrap, .txn-table-wrap, .drawer__table-wrap, .modal'
    let start = null

    const onStart = e => {
      if (e.touches.length !== 1) { start = null; return }
      const t = e.touches[0]
      start = { x: t.clientX, y: t.clientY, own: !!(e.target.closest && e.target.closest(OWN_SWIPE)) }
    }
    const onEnd = e => {
      if (!start) return
      const t = e.changedTouches[0]
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      const from = start
      start = null
      if (Math.abs(dx) < MIN_DX || Math.abs(dx) < Math.abs(dy) * 1.5) return   // too short or mostly vertical
      if (dx > 0) {
        // Opening: only from the left edge (or the rail), and never from inside a row that scrolls sideways
        if (tablet.matches && from.x <= RAIL) setRailOpen(true)
        else if (small.matches && from.x <= EDGE && !from.own) setMenuOpen(true)
      } else if (!from.own || from.x > RAIL) {
        setRailOpen(false)
        setMenuOpen(false)
      }
    }
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchend', onEnd, { passive: true })
    return () => {
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchend', onEnd)
    }
  }, [])

  // Number of unread admin replies, shown on Contact Us and on the account row
  const [unreadReplies, setUnreadReplies] = useState(0)
  // How many of those the user has already "seen" by opening Contact Us, Feedback or Notifications. The badge shows only replies
  // beyond that number, so it goes away on opening the page (even if no message was read) and comes back only for a new reply.
  const ackKey = `unread_replies_seen_${currentUser?.id ?? currentUser?.email ?? ''}`
  const [ackCount, setAckCount] = useState(() => {
    try { return Number(localStorage.getItem(ackKey)) || 0 } catch { return 0 }
  })
  const saveAck = n => {
    setAckCount(n)
    try { localStorage.setItem(ackKey, String(n)) } catch { /* storage unavailable: the badge just returns after a reload */ }
  }
  const onSeenPage = activeNav === 'contact' || activeNav === 'notifications'
  // Refresh the badge whenever the user changes page (admins don't have it)
  useEffect(() => {
    if (isAdmin) return undefined
    let cancelled = false
    const refresh = () => {
      api.contact.unreadReplies()
        .then(r => {
          if (cancelled) return
          const count = r?.count || 0
          setUnreadReplies(count)
          let stored = 0
          try { stored = Number(localStorage.getItem(ackKey)) || 0 } catch { /* ignore */ }
          // On a "seen" page everything counts as seen; replies that were read (count dropped) lower the mark too
          if (onSeenPage) { if (stored !== count) saveAck(count) } else if (count < stored) saveAck(count)
        })
        .catch(() => {})
    }
    refresh()
    window.addEventListener('contact-replies-seen', refresh)
    return () => {
      cancelled = true
      window.removeEventListener('contact-replies-seen', refresh)
    }
  }, [activeNav, isAdmin, ackKey])

  const { can, keys } = usePlanFeatures()
  // Menu items for this user: associates don't see transactions, only advocates see expenses, and plan features can hide items
  const navItems = isAdmin
    ? ADMIN_NAV_ITEMS
    : NAV_ITEMS.filter(item => {
        if (isAssociate && item.id === 'transactions') return false
        if (!isAssociate && item.id === 'expenses') return false
        // Corporate view: only for a corporate account on a corporate plan; allotted cases: only for the advocates a corporate account created
        if (item.id === 'corporate' && (isAssociate || currentUser?.corporateId || !keys?.includes('corporate'))) return false
        if (item.id === 'allotted' && !currentUser?.corporateId) return false
        if (NAV_FEATURE[item.id] && !can(NAV_FEATURE[item.id])) return false
        return true
      })
  // The admin item stays highlighted except when the admin opens their own profile
  const isActive = id => (id === 'admin' ? shownNav !== 'profile' : shownNav === id)
  // A plain click moves the highlight; Ctrl/Cmd/Shift clicks open a new tab, so the highlight stays
  const pickNav = (e, id) => {
    if (e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) setPendingNav(id)
    closeMenus()
  }

  // The Cases page file is fetched while the browser is idle, so the first click on it has nothing to download
  useEffect(() => {
    if (isAdmin) return undefined
    const idle = window.requestIdleCallback || (fn => setTimeout(fn, 1500))
    const cancel = window.cancelIdleCallback || clearTimeout
    const handle = idle(() => preloadPage('cases'))
    return () => cancel(handle)
  }, [isAdmin])

  const name    = currentUser?.name    || ''
  const barNo   = String(currentUser?.barNo || '').trim()
  // A corporate account is not shown as an advocate
  const isCorporate = !!currentUser?.corporateAccount && !isAssociate

  // Close the drawer and the account pop-up (the links themselves do the navigating)
  const closeMenus = () => {
    setMenuOpen(false)
    setUserMenuOpen(false)
    setRailOpen(false)
  }

  // Change page from a button and close any open menu
  const goTo = id => {
    setActiveNav(id)
    closeMenus()
  }

  // URL of a menu item
  const pathFor = id => navToPath(id, isAdmin)

  // Clicking the InterNyay logo opens the home page: the dashboard, or the admin console for admins
  const homePath = isAdmin ? ADMIN_PATH : HOME_PATH

  // Advocates and associates get the account pop-up; admins go straight to the profile
  const hasUserMenu = !isAdmin

  // Other accounts already signed in on this browser (read when the menu is open, so the list is always current)
  const otherAccounts = hasUserMenu && userMenuOpen
    ? getAccounts().filter(a => a.id !== accountIdOf(currentUser))
    : []
  // Highlight the user row on the profile, plan and contact pages
  const userRowActive = activeNav === 'profile' || activeNav === 'myplan' || activeNav === 'contact'
  // Unread replies show on the account row while the pop-up is closed
  const badgeCount = onSeenPage ? 0 : Math.max(0, unreadReplies - ackCount)
  const unreadBadge = badgeCount > 0 && (
    <span className="nav-item__badge" aria-label={`${badgeCount} unread repl${badgeCount === 1 ? 'y' : 'ies'}`}>
      {badgeCount}
    </span>
  )

  // Top bar, drawer overlay, then the sidebar itself
  return (
    <>
      {/* Top bar with the hamburger button (small screens only) */}
      <div className="topbar">
        <button type="button"
          className="topbar__hamburger"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </button>
        <Link to={homePath} className="topbar__brand brand-link" onClick={closeMenus} aria-label="Go to dashboard">
          <BrandLogo size="sm" tagline={false} />
        </Link>
      </div>

      {/* Dark overlay behind the open drawer; tapping it closes the menu */}
      {menuOpen && (
        <div className="sidebar-overlay" onClick={() => setMenuOpen(false)} />
      )}

      {/* Close arrow sits outside the drawer so it can overlap its edge without being clipped */}
      {menuOpen && (
        <button type="button"
          className="sidebar__close"
          onClick={() => setMenuOpen(false)}
          aria-label="Close menu"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
      )}

      {railOpen && <div className="sidebar-rail-scrim" onClick={() => setRailOpen(false)} />}

      <div className={`sidebar${menuOpen ? ' sidebar--open' : ''}${railOpen ? ' sidebar--rail-open' : ''}`} onTouchStart={onDrawerTouchStart} onTouchEnd={onDrawerTouchEnd}>
        <div className="sidebar__brand">
          <Link to={homePath} className="sidebar__brand-row brand-link" onClick={closeMenus} aria-label="Go to dashboard">
            <BrandMark size="md" className="sidebar__brand-collapsed" />
            <BrandLogo size="side" className="sidebar__brand-name" />
          </Link>
        </div>

        {/* Main navigation links */}
        <nav className="sidebar__nav">
          {navItems.map(({ id, icon, label, shortLabel, group }, i) => (
            <Fragment key={id}>
              {/* Section heading above the first visible item of each group */}
              {group && group !== navItems[i - 1]?.group && <p className="sidebar__group">{group}</p>}
            <Link
              to={pathFor(id)}
              className={`nav-item${isActive(id) ? ' active' : ''}`}
              aria-current={isActive(id) ? 'page' : undefined}
              title={label}
              onClick={e => pickNav(e, id)}
            >
              <span className="nav-item__icon"><Icon name={icon} /></span>
              {shortLabel ? <FitLabel full={label} short={shortLabel} /> : <span className="nav-item__label">{label}</span>}
            </Link>
            </Fragment>
          ))}
        </nav>

        {/* Bottom block with the user menu, profile row and sign out */}
        <div className="sidebar__user" ref={userMenuRef}>
          {hasUserMenu && userMenuOpen && (
            <div className="sidebar__user-menu" role="menu">
              <Link
                to={pathFor('profile')}
                role="menuitem"
                className={`sidebar__user-menu-item${activeNav === 'profile' ? ' is-active' : ''}`}
                onClick={closeMenus}
              >
                <span className="nav-item__icon"><Icon name="user" /></span>
                <span className="sidebar__user-menu-text">My Profile</span>
              </Link>
              {!isAssociate && (
                <Link
                  to={pathFor('myplan')}
                  role="menuitem"
                  className={`sidebar__user-menu-item${activeNav === 'myplan' ? ' is-active' : ''}`}
                  onClick={closeMenus}
                >
                  <span className="nav-item__icon"><Icon name="card" /></span>
                  <span className="sidebar__user-menu-text">My Plan</span>
                </Link>
              )}
              <Link
                to={pathFor('contact')}
                role="menuitem"
                className={`sidebar__user-menu-item${activeNav === 'contact' ? ' is-active' : ''}`}
                onClick={closeMenus}
              >
                <span className="nav-item__icon"><Icon name="mail" /></span>
                <span className="sidebar__user-menu-text">Contact Us</span>
                {unreadBadge}
              </Link>
              {/* Opens the Contact Us form with the Feedback topic chosen; the admin reads it in the Contact inbox */}
              <Link
                to={`${pathFor('contact')}?topic=feedback`}
                role="menuitem"
                className="sidebar__user-menu-item"
                onClick={closeMenus}
              >
                <span className="nav-item__icon"><Icon name="megaphone" /></span>
                <span className="sidebar__user-menu-text">Give Feedback</span>
              </Link>
              {/* Switches the whole app between the light and the dark look; the choice stays on this device */}
              <button
                type="button"
                role="menuitem"
                className="sidebar__user-menu-item"
                onClick={toggleTheme}
              >
                <span className="nav-item__icon"><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></span>
                <span className="sidebar__user-menu-text">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
              </button>

              {/* Accounts that are already signed in: one tap to switch, no password needed */}
              <div className="sidebar__user-menu-sep" role="separator" />
              <p className="sidebar__user-menu-label">Switch account</p>
              {otherAccounts.map(account => (
                <button
                  key={account.id}
                  type="button"
                  role="menuitem"
                  className="sidebar__user-menu-item sidebar__user-menu-item--account"
                  onClick={() => switchAccount(account.id)}
                  title={`Switch to ${account.user?.name || account.user?.email || 'this account'}`}
                >
                  <Avatar
                    key={account.user?.profilePicture || 'none'}
                    picture={account.user?.profilePicture}
                  />
                  <span className="sidebar__account-text">
                    <span className="sidebar__account-name">{account.user?.name || 'Account'}</span>
                    <span className="sidebar__account-sub">
                      {String(account.user?.role || '').toUpperCase() === 'ASSOCIATE' ? 'Associate' : account.user?.corporateAccount ? 'Corporate' : 'Advocate'}
                      {account.user?.email ? ` · ${account.user.email}` : ''}
                    </span>
                  </span>
                </button>
              ))}
              <button
                type="button"
                role="menuitem"
                className="sidebar__user-menu-item"
                onClick={addAccount}
              >
                <span className="nav-item__icon"><Icon name="user" /></span>
                <span className="sidebar__user-menu-text">Add another account</span>
              </button>
            </div>
          )}
          <button
            className={`sidebar__user-row sidebar__user-row--btn${userRowActive ? ' sidebar__user-row--active' : ''}`}
            onClick={() => (hasUserMenu ? setUserMenuOpen(o => !o) : goTo('profile'))}
            aria-haspopup={hasUserMenu ? 'menu' : undefined}
            aria-expanded={hasUserMenu ? userMenuOpen : undefined}
            title={isAssociate ? 'Profile and contact us' : hasUserMenu ? 'Profile, plan and contact us' : isCorporate ? 'View / edit corporate profile' : 'View / edit advocate profile'}
          >
            <Avatar
              key={currentUser?.profilePicture || 'none'}
              picture={currentUser?.profilePicture}
            />
            <div className="sidebar__user-text">
              <div className="sidebar__user-name-row">
                <p className="sidebar__user-name">{name || (isAssociate ? 'Associate' : isCorporate ? 'Corporate' : 'Advocate')}</p>
                {hasUserMenu && <span className={`sidebar__user-caret${userMenuOpen ? ' is-open' : ''}`} aria-hidden="true" />}
              </div>
              <p className="sidebar__user-bar">
                {isAdmin ? 'ADMINISTRATOR' : (isCorporate ? 'CORPORATE' : barNo || (isAssociate ? 'ASSOCIATE' : 'ADVOCATE'))}
              </p>
            </div>
            {hasUserMenu && !userMenuOpen && unreadBadge}
          </button>
          <button type="button" className="nav-item nav-item--danger" title="Sign Out" onClick={() => setConfirmSignOut(true)}>
            <span className="nav-item__icon"><Icon name="logout" /></span>
            <span className="nav-item__label">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tablet rail: expands the icon rail to show labels (see sidebar-rail.css) */}
      <button type="button"
        className={`sidebar__rail-toggle${railOpen ? ' is-open' : ''}`}
        onClick={() => setRailOpen(o => !o)}
        aria-expanded={railOpen}
        aria-label={railOpen ? 'Collapse menu' : 'Expand menu'}
        title={railOpen ? 'Collapse menu' : 'Expand menu'}
      >
        <svg className="sidebar__rail-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
          strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="9 6 15 12 9 18" />
        </svg>
                </button>

      {!isAdmin && (
        <>
          <nav ref={bottomNavRef} className="bottom-nav" aria-label="Primary">
            <div className="bottom-nav__pill">
              {BOTTOM_LEFT.map(({ id, icon, label }) => (
                <Link key={id} to={pathFor(id)} onClick={e => pickNav(e, id)}
                  className="bottom-nav__item" title={label} aria-label={label}
                  aria-current={shownNav === id ? 'page' : undefined}>
                  <span className="bottom-nav__icon"><Icon name={icon} /></span>
                  <span className="bottom-nav__label">{label}</span>
                </Link>
              ))}
            </div>
            <div className="bottom-nav__pill">
              {BOTTOM_RIGHT.map(({ id, icon, label }) => (
                <Link key={id} to={pathFor(id)} onClick={e => pickNav(e, id)}
                  className="bottom-nav__item" title={label} aria-label={label}
                  aria-current={shownNav === id ? 'page' : undefined}>
                  <span className="bottom-nav__icon"><Icon name={icon} /></span>
                  <span className="bottom-nav__label">{label}</span>
                </Link>
              ))}
              <button type="button" className="bottom-nav__item" onClick={() => setMenuOpen(true)}
                title="More" aria-label="More pages" aria-expanded={menuOpen}
                aria-current={shownNav && !BOTTOM_ITEMS.some(i => i.id === shownNav) ? 'page' : undefined}>
                <span className="bottom-nav__icon" aria-hidden="true">⋯</span>
                <span className="bottom-nav__label">More</span>
              </button>
            </div>
          </nav>
        </>
      )}

      {/* Asks before signing out; rendered on document.body so the sidebar drawer cannot clip it */}
      {confirmSignOut && createPortal(
        <div className="overlay overlay--stacked confirm-overlay" onClick={e => { if (e.target === e.currentTarget) setConfirmSignOut(false) }}>
          <div className="modal modal--sm confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="signout-title" aria-describedby="signout-message">
            <div className="confirm-dialog__head">
              <span className="confirm-dialog__icon" aria-hidden="true"><Icon name="logout" /></span>
              <h2 className="modal__title confirm-dialog__title" id="signout-title">Sign out?</h2>
            </div>
            <p className="confirm-dialog__message" id="signout-message">Are you sure you want to sign out?</p>
            <div className="form-actions confirm-dialog__actions">
              <button type="button" ref={signOutCancelRef} className="btn-outline" onClick={() => setConfirmSignOut(false)}>Cancel</button>
              <button type="button" className="btn-gold" onClick={() => { setConfirmSignOut(false); handleLogout() }}>Sign Out</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}