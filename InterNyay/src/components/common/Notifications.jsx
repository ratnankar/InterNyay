import { useState } from 'react'
import { useApp } from '../../context/AppContext'
import { NOTIFICATION_SOURCES } from '../../constants/notifications'
import { formatShortDate, formatTimestamp } from '../../utils/dateUtils'
import { clickableProps } from '../../utils/clickable'
import useNotifications from '../../hooks/useNotifications'
import useNotificationPdf from '../../hooks/useNotificationPdf'
import NotificationPdfModal from './NotificationPdfModal'
import NotificationDetailModal from './NotificationDetailModal'
import Dropdown from './Dropdown'

import Icon from './Icon'
const PREVIEW_LIMIT = 5

export default function Notifications() {
  const { setActiveNav } = useApp()
  const { source, setSource, items, loading, error, refetch } = useNotifications()
  const { preview, viewPdf, closePreview, pdfError, clearPdfError } = useNotificationPdf()

  const [selected, setSelected] = useState(null)

  const shown = items.slice(0, PREVIEW_LIMIT)
  const errorMessage = error || pdfError

  return (
    <div className="card notifications-panel">
      <div className="notifications-panel__header">
        <h2 className="section-title">Notifications &amp; Circulations</h2>
        <span className="notifications-panel__count">
          {items.length} update{items.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="notifications-panel__toolbar">
        <Dropdown
          className="form-input notifications-panel__filter"
          wrapperClassName="u-flex-1 u-minw-0"
          value={source}
          onChange={e => setSource(e.target.value)}
        >
          {NOTIFICATION_SOURCES.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Dropdown>

        <button
          type="button"
          className="notifications-panel__more"
          title={`Open all ${items.length} notification${items.length !== 1 ? 's' : ''}`}
          onClick={() => setActiveNav('notifications')}
        >
          See more <Icon name="arrow-right" />
        </button>
      </div>

      {loading ? (
        <div className="notifications-panel__loading">
          {[1, 2, 3].map(i => <div key={i} className="notif-skeleton-row" />)}
        </div>
      ) : errorMessage ? (
        <div className="notifications-panel__error">
          <span><Icon name="warning" /> {errorMessage}</span>
          <button type="button" className="btn-outline btn-outline--sm" onClick={() => { clearPdfError(); refetch() }}>Retry</button>
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon"><Icon name="bell" duotone /></div>
          <p className="empty-state__desc">No notifications for this filter</p>
        </div>
      ) : (
        <div className="notif-list">
          {shown.map(n => (
            <div key={n.id} className="notif-row notif-row--clickable" title="Open notification" {...clickableProps(() => setSelected(n))}>
              <div className="notif-row__body">
                <div className="notif-row__meta">
                  <span className="notif-row__source">{n.source}</span>
                  {n.important && <span className="notif-tag notif-tag--important">Important</span>}
                </div>
                <p className="notif-row__title">{n.title}</p>
                <span className="notif-row__time">{n.createdAt ? formatTimestamp(n.createdAt) : formatShortDate(n.date)}</span>
              </div>
              {n.hasPdf && (
                <div className="notif-row__pdf-actions">
                  <button type="button"
                    className="notif-row__pdf-btn"
                    title="View PDF"
                    onClick={e => viewPdf(e, n)}
                  >
                    <Icon name="pdf" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <NotificationDetailModal notification={selected} onClose={() => setSelected(null)} onViewPdf={viewPdf} />
      <NotificationPdfModal preview={preview} onClose={closePreview} />
    </div>
  )
}
