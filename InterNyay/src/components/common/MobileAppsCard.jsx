import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { appDownloads } from '../../constants/appLinks'
import useAppLinks from '../../hooks/useAppLinks'

export default function MobileAppsCard() {
  const ref = useRef(null)
  const { hash, key } = useLocation()
  const apps = useAppLinks()

  useEffect(() => {
    if (hash !== '#apps') return undefined
    const timer = setTimeout(() => ref.current?.scrollIntoView({ block: 'start' }), 150)
    return () => clearTimeout(timer)
  }, [hash, key])

  return (
    <div className="card profile-card mobile-apps" id="apps" ref={ref}>
      <h3 className="section-title">Mobile Apps</h3>
      <p className="profile-note">Install on your phone and sign in with this same account.</p>
      <ul className="mobile-apps__list">
        {apps.map(app => {
          const { links, waiting } = appDownloads(app)
          return (
            <li key={app.id} className="mobile-apps__item">
              <img className="mobile-apps__logo" src={app.logo} alt="" width="48" height="48" loading="lazy" />
              <div className="mobile-apps__info">
                <p className="mobile-apps__name">{app.name}</p>
                <p className="mobile-apps__text">{app.text}</p>
                {waiting.length > 0 && <p className="mobile-apps__soon">{waiting.join(' and ')}: coming soon</p>}
              </div>
              {links.length > 0 && (
                <div className="mobile-apps__links">
                  {links.map(link => (
                    <a key={link.label} className="btn-outline" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
