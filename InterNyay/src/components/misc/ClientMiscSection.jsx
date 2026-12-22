import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../services/api'
import { navToPath } from '../../routes/paths'
import { onLiveRefresh } from '../../utils/liveRefresh'
import { formatDisplayDate } from '../../utils/dateUtils'
import { getErrorMessage } from '../../utils/errorMessages'
import SeeMoreList from '../common/SeeMoreList'
import { isDisposed, statusText } from './miscUtils'

export default function ClientMiscSection({ clientId, onOpen }) {
  const navigate = useNavigate()
  const [result, setResult] = useState({ clientId: null, items: [], error: '' })

  const load = useCallback(() => {
    api.miscApplications.forClient(clientId)
      .then(items => setResult({ clientId, items: items || [], error: '' }))
      .catch(e => setResult(prev => (prev.clientId === clientId && !prev.error
        ? prev
        : { clientId, items: [], error: getErrorMessage(e, 'Could not load the applications') })))
  }, [clientId])

  useEffect(() => { load() }, [load])
  useEffect(() => onLiveRefresh(load), [load])

  const current = result.clientId === clientId
  const items = current ? result.items : []
  const error = current ? result.error : ''

  function open(app) {
    onOpen()
    navigate(navToPath('miscapps'), { state: { openId: app.id } })
  }

  if (!items.length && !error) return null

  return (
    <div>
      <div className="case-detail__docs-label-row">
        <p className="case-detail__docs-label u-mt-0">
          Misc. Applications{error ? '' : ` (${items.length})`}
        </p>
      </div>

      {error && <p className="fee-hearing-empty" role="alert">{error}</p>}

      <SeeMoreList items={items} step={10} resetKey={clientId}>
        {shown => shown.map(app => (
          <div
            key={app.id}
            className="client-case-row u-pointer"
            role="button"
            tabIndex={0}
            title="Open application"
            onClick={() => open(app)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                open(app)
              }
            }}
          >
            <div className="client-case-row__info">
              <p className="client-case-row__title">{app.applicationType}</p>
              <p className="case-card__info">
                {[app.caseTitle, app.caseNo && `Case No: ${app.caseNo}`, app.court].filter(Boolean).join(' • ')}
              </p>
              <div className="case-card__meta-row u-mt-4">
                <span className="badge badge--case-type">{statusText(app)}</span>
                {!isDisposed(app) && (
                  <span className="case-card__info">
                    Next Hearing: {app.hearingDate ? formatDisplayDate(app.hearingDate) : '—'}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </SeeMoreList>
    </div>
  )
}
