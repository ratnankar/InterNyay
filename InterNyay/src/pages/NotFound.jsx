import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import ErrorPage from '../components/common/ErrorPage'
import { ADMIN_PATH, HOME_PATH } from '../routes/paths'

export default function NotFound({ embedded = false, isAdmin = false }) {
  const { loggedIn } = useApp()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()

  const home = loggedIn && isAdmin ? { to: ADMIN_PATH, label: 'Go to admin console' }
    : loggedIn ? { to: HOME_PATH, label: 'Go to dashboard' }
    : { to: '/', label: 'Go to home page' }
  const canGoBack = typeof window !== 'undefined' && window.history.length > 1

  return (
    <ErrorPage
      embedded={embedded}
      icon="search"
      code="404"
      title="Page not found"
      message="The link you followed is broken or the page has moved. Check the address for typing mistakes, or use one of the options below."
      address={`${pathname}${search}`}
    >
      <Link to={home.to} className="btn-gold">{home.label}</Link>
      {canGoBack && <button type="button" className="btn-outline" onClick={() => navigate(-1)}>Go back</button>}
      {!loggedIn && <Link to="/login" className="btn-outline">Sign in</Link>}
    </ErrorPage>
  )
}
