import { useState } from 'react'
import api from '../../services/api'
import { useApp } from '../../context/AppContext'
import { getErrorMessage } from '../../utils/errorMessages'
import Icon from './Icon'
import { useBusy } from '../../utils/busyStore'

const GOOD = new Set(['UPDATED', 'UNCHANGED'])

export default function CauseListRefreshButton({ caseId, dateKey, onDone, withLabel = false, hasNumber = true }) {
  const { addToast } = useApp()
  const [working, setWorking] = useState(false)
  const running = useBusy('POST', `/cases/${caseId}/cause-list/refresh`, { date: dateKey })
  const busy = working || running

  async function refresh(e) {
    e.stopPropagation()
    if (busy) return
    setWorking(true)

    try {
      const r = await api.cases.refreshCauseList(caseId, dateKey)
      const text = r.status === 'UPDATED' && r.causeListNo != null
        ? `Cause list number updated: ${r.causeListNo}`
        : r.message || 'Cause list checked'
      addToast(text, GOOD.has(r.status) ? undefined : 'error')
      onDone?.()
    } catch (err) {
      addToast(getErrorMessage(err, 'Could not refresh the cause list'), 'error')
    } finally {
      setWorking(false)
    }
  }

  const title = busy ? 'Checking the cause list…' : 'Refresh cause list number'

  if (withLabel) {
    return (
      <button type="button" className="btn-outline btn-outline--sm" data-short="Cause list"
        onClick={refresh} disabled={busy} title={title}>
        <Icon name="refresh" className={busy ? 'icon--spin' : undefined} /> {busy ? 'Checking…' : 'Refresh Cause List'}
      </button>
    )
  }

  if (!hasNumber) {
    return (
      <button type="button" className={`cause-list-refresh cause-list-refresh--labelled${busy ? ' cause-list-refresh--busy' : ''}`}
        onClick={refresh} disabled={busy} title="Look up this case's cause list number">
        <Icon name="refresh" /> {busy ? 'Checking…' : 'Get Cause List No.'}
      </button>
    )
  }

  return (
    <button type="button" className={`cause-list-refresh${busy ? ' cause-list-refresh--busy' : ''}`}
      onClick={refresh} disabled={busy} title={title} aria-label={title}>
      <Icon name="refresh" />
    </button>
  )
}
