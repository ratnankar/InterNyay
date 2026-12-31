import { useLocation } from 'react-router-dom'
import { getTheme } from '../../utils/theme'
import { isPublicPath } from '../../routes/paths'
import PageSkeleton from './PageSkeleton'

function hasSession() {
  try {
    return !!localStorage.getItem('internyay_token')
  } catch {
    return false
  }
}

export default function AppBoot() {
  const { pathname } = useLocation()
  if (!hasSession() || isPublicPath(pathname) || pathname.startsWith('/forms/fill')) {
    return <div className="route-loading" role="status" aria-label="Loading" />
  }
  return (
    <div className={`app-boot${getTheme() === 'dark' ? ' app-boot--dark' : ''}`}>
      <div className="app-boot__side" aria-hidden="true" />
      <div className="app-boot__main">
        <div className="app-boot__top" aria-hidden="true" />
        <PageSkeleton />
      </div>
    </div>
  )
}
