import { useCallback, useRef, useState } from 'react'
import api from '../services/api'
import { caseClientsByNumber, caseHasWhatsappNumber } from '../utils/caseClients'
import { formatDisplayDate } from '../utils/dateUtils'
import { formatCurrency } from '../utils/formatUtils'
import { getErrorMessage } from '../utils/errorMessages'
import { confirmDialog } from '../utils/confirmDialog'
import { isActionBusyPath, useBusyTick } from '../utils/busyStore'
import { plural } from '../utils/text'

const BUSY_PATHS = {
  hearing: id => `/whatsapp/cases/${id}/hearing-reminder`,
  payment: id => `/whatsapp/cases/${id}/payment-reminder`,
  case:    id => `/whatsapp/cases/${id}/auto`,
}

export default function useWhatsApp({
  cases, setCases, clients, addToast, getCaseFeeSummary, openClientForEdit,
}) {
  const [busy, setBusy] = useState({})
  const inFlight = useRef(new Set())
  useBusyTick()

  const runOnce = useCallback(async (key, fn) => {
    if (inFlight.current.has(key)) return
    inFlight.current.add(key)
    setBusy(b => ({ ...b, [key]: true }))
    try {
      await fn()
    } finally {
      inFlight.current.delete(key)
      setBusy(b => { const n = { ...b }; delete n[key]; return n })
    }
  }, [])

  const caseHasReminderNumber = c => caseHasWhatsappNumber(c, clients)

  const caseRemindersOn = c => c.whatsappReminders !== false && caseHasReminderNumber(c)

  const toggleCaseReminders = c => runOnce(`case-${c.id}`, async () => {
    if (!caseHasReminderNumber(c)) {
      await askToAddNumber(c, 'automatic reminder')
      return
    }
    const turnOn = c.whatsappReminders === false
    try {
      await api.whatsapp.setCase(c.id, turnOn, c.reminderDaysBefore || 1)
      setCases(prev => prev.map(x => (x.id === c.id ? { ...x, whatsappReminders: turnOn } : x)))
      addToast(`Auto reminder ${turnOn ? 'on' : 'off'} for this case`)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not change reminders for this case'), 'error')
    }
  })

  const setCaseReminderDays = (c, days) => runOnce(`case-${c.id}`, async () => {
    const enabled = c.whatsappReminders !== false
    try {
      await api.whatsapp.setCase(c.id, enabled, days)
      setCases(prev => prev.map(x => (x.id === c.id ? { ...x, reminderDaysBefore: days } : x)))
      addToast(`Auto reminder now fires ${days} day${days === 1 ? '' : 's'} before the hearing`)
    } catch (e) {
      addToast(getErrorMessage(e, 'Could not change the reminder timing for this case'), 'error')
    }
  })

  function report(result, what) {
    const { sent = 0, failed = 0, noNumber = 0, dryRun, problems = [] } = result || {}

    if (sent > 0) {
      addToast(dryRun
        ? `Test mode — ${what} logged for ${plural(sent, 'client')}, not actually sent`
        : `${what[0].toUpperCase()}${what.slice(1)} sent to ${plural(sent, 'client')}`)
    }
    if (failed > 0) {
      addToast(`Could not send to ${plural(failed, 'client')} — ${problems.join('; ') || 'unknown error'}`, 'error')
    }
    if (noNumber > 0) {
      addToast(
        `${plural(noNumber, 'client')} ${noNumber === 1 ? 'has' : 'have'} no WhatsApp number saved, so nothing was sent to them. Add the number in the client's profile`,
        'error'
      )
    }
    if (!sent && !failed && !noNumber) addToast('No message was sent', 'error')
  }

  async function askToAddNumber(c, what) {
    const { missing } = caseClientsByNumber(c, clients)
    if (missing.length === 0) {
      addToast('Add a client with a phone number to this case to turn on automatic reminders', 'error')
      return false
    }
    const who = missing.map(m => m.name).join(', ')
    const goAdd = await confirmDialog({
      title: 'Add a phone number',
      message: `${who} ${missing.length === 1 ? 'has' : 'have'} no phone number saved, so the ${what} can't be sent.\n\nAdd the number now?`,
      confirmLabel: 'Add number',
      cancelLabel: 'Not now',
    })
    const target = missing.find(m => m.client)
    if (goAdd && target) { openClientForEdit?.(target.client); return true }
    return false
  }

  async function recipientsOrAskForNumber(c, what) {
    const { withNumber, missing } = caseClientsByNumber(c, clients)
    if (withNumber.length === 0 && missing.length > 0) {
      await askToAddNumber(c, what)
      return null
    }
    return { names: withNumber.map(m => m.name), skipped: missing.map(m => m.name) }
  }

  const skippedNote = skipped => (skipped.length
    ? `\n\nNo WhatsApp number saved for ${skipped.join(', ')}, so they will be skipped. You can add it in their profile.`
    : '')

  const sendHearingReminder = async c => {
    if (!c?.nextHearing) {
      addToast('This case has no next hearing date to remind about', 'error')
      return
    }

    const to = await recipientsOrAskForNumber(c, 'hearing reminder')
    if (!to) return
    const ok = await confirmDialog({
      title: 'Send hearing reminder?',
      message: `Send a WhatsApp hearing reminder to ${to.names.join(', ')}?\n\n${c.title}\nHearing: ${formatDisplayDate(c.nextHearing)}${skippedNote(to.skipped)}`,
      confirmLabel: 'Send',
    })
    if (!ok) return

    return runOnce(`hearing-${c.id}`, async () => {
      try {
        report(await api.whatsapp.sendHearingReminder(c.id), 'hearing reminder')
      } catch (e) {
        addToast(getErrorMessage(e, 'Could not send the reminder'), 'error')
      }
    })
  }

  const sendPaymentReminder = async caseOrId => {
    const c = typeof caseOrId === 'object'
      ? caseOrId
      : cases.find(x => String(x.id) === String(caseOrId))
    if (!c) return

    const due = getCaseFeeSummary(c).due
    if (due <= 0) {
      addToast('Nothing is due on this case', 'error')
      return
    }

    const to = await recipientsOrAskForNumber(c, 'payment reminder')
    if (!to) return
    const ok = await confirmDialog({
      title: 'Send payment reminder?',
      message: `Send a WhatsApp payment reminder to ${to.names.join(', ')}?\n\n${c.title}\nAmount due: ${formatCurrency(due)}${skippedNote(to.skipped)}`,
      confirmLabel: 'Send',
    })
    if (!ok) return

    return runOnce(`payment-${c.id}`, async () => {
      try {
        report(await api.whatsapp.sendPaymentReminder(c.id), 'payment reminder')
      } catch (e) {
        addToast(getErrorMessage(e, 'Could not send the reminder'), 'error')
      }
    })
  }

  return {
    whatsappBusy: new Proxy(busy, {
      get(target, key) {
        if (target[key]) return true
        const m = typeof key === 'string' && key.match(/^(hearing|payment|case)-(.+)$/)
        return m ? isActionBusyPath(BUSY_PATHS[m[1]](m[2])) : false
      },
    }),
    toggleCaseReminders,
    caseRemindersOn,
    caseHasReminderNumber,
    setCaseReminderDays,
    sendHearingReminder,
    sendPaymentReminder,
  }
}
