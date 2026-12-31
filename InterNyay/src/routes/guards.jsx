import { Navigate, Outlet, useLocation, useMatches } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import NotFound from '../pages/NotFound'
import { AuthPage, AppLayout, ChoosePlan, ChooseCourts } from './lazy'
import { ADMIN_PATH, HOME_PATH, destinationAfterLogin } from './paths'

function cachedRole() {
  try { return String(JSON.parse(localStorage.getItem('internyay_user') || '{}').role || '').toUpperCase() } catch { return '' }
}

export function useSessionRole() {
  const { loggedIn, currentUser } = useApp()
  if (!loggedIn) return ''
  return String(currentUser?.role || cachedRole()).toUpperCase()
}

export function PublicOnly() {
  const { loggedIn } = useApp()
  const location = useLocation()
  const role = useSessionRole()
  if (!loggedIn) return <Outlet />
  return <Navigate to={destinationAfterLogin(location.state?.from, role)} replace />
}

export function RequireAuth() {
  const { loggedIn, justSignedOut, planPromptOpen, courtPromptOpen } = useApp()
  const location = useLocation()
  const role = useSessionRole()

  const matches = useMatches()
  const unknownAddress = matches[matches.length - 1]?.params?.['*'] !== undefined

  if (!loggedIn) {
    if (justSignedOut) return <Navigate to="/" replace />
    if (unknownAddress) return <NotFound />
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  if (role === 'ADMIN' && unknownAddress) return <NotFound isAdmin />
  if (role === 'ADMIN') return <Navigate to={ADMIN_PATH} replace />
  if (planPromptOpen && role !== 'ASSOCIATE') return <ChoosePlan />
  if (courtPromptOpen) return <ChooseCourts />
  return <Outlet />
}

export function AdminArea() {
  const { loggedIn, justSignedOut } = useApp()
  const role = useSessionRole()
  if (!loggedIn && justSignedOut) return <Navigate to="/" replace />
  if (!loggedIn) return <AuthPage />
  if (role && role !== 'ADMIN') return <Navigate to={HOME_PATH} replace />
  return <AppLayout />
}
