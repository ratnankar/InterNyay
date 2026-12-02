import { MEDIATION_DISPOSED, MEDIATION_PENDING } from '../../constants/data'
import { formatDisplayDate } from '../../utils/dateUtils'

export const isMediationDisposed = mediation => mediation?.status === MEDIATION_DISPOSED

export const mediationStatusText = mediation => {
  if (isMediationDisposed(mediation) && mediation.disposalOutcome) return `${mediation.status} - ${mediation.disposalOutcome}`
  return mediation?.status || MEDIATION_PENDING
}

export const mediationAccent = mediation => {
  if (isMediationDisposed(mediation)) return String(mediation.disposalOutcome || 'disposed').toLowerCase()
  return 'pending'
}

export function formatTime(value) {
  const match = /^(\d{1,2}):(\d{2})/.exec(String(value || ''))
  if (!match) return ''
  const hours = Number(match[1])
  if (hours > 23) return ''
  return `${hours % 12 || 12}:${match[2]} ${hours < 12 ? 'AM' : 'PM'}`
}

export function formatDateTime(date, time) {
  if (!date) return ''
  const clock = formatTime(time)
  return clock ? `${formatDisplayDate(date)}, ${clock}` : formatDisplayDate(date)
}

export const isDateReached = (date, today) => !date || date <= today

export function validateUpdate({ hasHeld, mediatorName, nextDate, nextTime, note }, heldDate) {
  const mediator = hasHeld ? String(mediatorName || '').trim() : ''
  const text = hasHeld ? String(note || '').trim() : ''
  if (!mediator && !text && !nextDate) return hasHeld ? 'Enter the mediator name, the next date or a note' : 'Choose the next date'
  if (nextDate && !nextTime) return 'Choose the time of the next mediation'
  if (!nextDate && nextTime) return 'Choose the date of the next mediation'
  if (nextDate && heldDate && nextDate <= heldDate) return 'The next date must be after the mediation date'
  return ''
}
