import { useEffect } from 'react'
import { BrandLogo } from './BrandMark'
import Icon from './Icon'

export default function ErrorPage({ code, title, message, address, icon = 'warning', details, embedded = false, children }) {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    const previousTitle = document.title
    document.title = `${title} · InterNyay`
    return () => { meta.remove(); document.title = previousTitle }
  }, [title])

  return (
    <div className={`errpage${embedded ? ' errpage--embedded' : ''}`}>
      {!embedded && (
        <header className="errpage__bar">
          <a href="/" className="errpage__brand" aria-label="InterNyay home"><BrandLogo tagline={false} /></a>
        </header>
      )}
      <main className="errpage__body" role="alert">
        <div className="errpage__card">
          <span className="errpage__icon" aria-hidden="true"><Icon name={icon} /></span>
          {code && <p className="errpage__code" aria-hidden="true">{code}</p>}
          <h1 className="errpage__title">{title}</h1>
          <p className="errpage__text">{message}</p>
          {address && (
            <p className="errpage__address" title={address}>
              <span>Address:</span>
              <code>{address}</code>
            </p>
          )}
          {children && <div className="errpage__actions">{children}</div>}
          {details && (
            <details className="errpage__details">
              <summary>Technical details</summary>
              <pre>{details}</pre>
            </details>
          )}
        </div>
      </main>
    </div>
  )
}
