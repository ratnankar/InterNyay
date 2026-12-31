import { FEE_TYPES, STAGEWISE_FEE_TYPE } from '../constants/data'
import { formatDay } from './dateUtils'

const ALL_FEE_TYPES = [...FEE_TYPES, STAGEWISE_FEE_TYPE]

export function feeTypesFor({ corporatePanel = false, hasClient = true } = {}) {
  if (corporatePanel) return [STAGEWISE_FEE_TYPE]
  if (hasClient) return FEE_TYPES
  return ALL_FEE_TYPES
}

export function feeTypeLabel(feeType) {
  return ALL_FEE_TYPES.find(t => t.value === feeType)?.label || 'One-Time'
}

const FEE_TYPE_ICONS = {
  TOTAL: 'money',
  DATEWISE: 'calendar',
  STAGEWISE: 'stairs',
}

export function feeTypeIcon(feeType) {
  return FEE_TYPE_ICONS[feeType] || FEE_TYPE_ICONS.TOTAL
}

export function stageTotal(rows) {
  return (Array.isArray(rows) ? rows : []).reduce((sum, r) => sum + (Number(r.amount) || 0), 0)
}

export function cleanStageFees(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(r => String(r.name || '').trim() !== '' || String(r.amount ?? '') !== '')
    .map(r => ({ ...r, name: String(r.name || '').trim() }))
}

export function cleanHearingFees(rows) {
  return (Array.isArray(rows) ? rows : [])
    .filter(r => String(r.date || '').trim() !== '')
    .filter(r =>
      String(r.amount ?? '').trim() !== '' ||
      String(r.amountReceived ?? '').trim() !== '' ||
      !!r.paid
    )
}

export function caseFeeSummary(c) {
  if (!c) {
    return { total: 0, paid: 0, due: 0, items: [] }
  }

  const items = []

  function pushHearingFees(rows, referenceAmount) {
    ;(rows || []).forEach(row => {
      const hasOwnAmount = row.amount !== '' && row.amount != null
      const hasReceived = row.amountReceived !== '' && row.amountReceived != null
      const received = hasReceived ? Number(row.amountReceived) || 0 : 0

      const amount = hasOwnAmount
        ? Number(row.amount) || 0
        : referenceAmount != null
          ? Number(referenceAmount) || 0
          : received

      const finalReceived = hasReceived ? received : (row.paid ? amount : 0)

      items.push({
        key: `hearing-${row.id}`,
        label: row.date ? `Hearing Fee — ${formatDay(row.date)}` : 'Hearing Fee',
        date: row.date,
        amount,
        paid: amount > 0 && finalReceived >= amount,
        amountReceived: finalReceived,
        remaining: Math.max(amount - finalReceived, 0),
      })
    })
  }

  if (c.feeType === 'DATEWISE') {
    if (c.initialAmount) {
      items.push({
        key: 'initial',
        label: 'Initial Amount',
        date: c.initialAmountDate || null,
        amount: Number(c.initialAmount) || 0,
        paid: !!c.initialPaid
      })
    }

    pushHearingFees(c.hearingFees, c.dateWiseAmount)
  } else if (c.feeType === 'STAGEWISE') {
    ;(c.stageFees || []).forEach(row => {
      const name   = String(row.name || '').trim()
      const amount = Number(row.amount) || 0

      if (!name && !amount) return

      items.push({
        key: `stage-${row.id}`,
        label: name ? `Stage — ${name}` : 'Stage',
        date: null,
        amount,
        paid: !!row.paid
      })
    })
  } else {
    if (c.initialAmount) {
      items.push({
        key: 'initial',
        label: 'Initial Amount',
        date: c.initialAmountDate || null,
        amount: Number(c.initialAmount) || 0,
        paid: !!c.initialPaid
      })
    }

    if (c.totalFeeAmount) {
      items.push({
        key: 'total',
        label: 'One-Time Fee',
        date: c.totalFeeAmountDate || null,
        amount: Number(c.totalFeeAmount) || 0,
        paid: !!c.totalFeePaid
      })
    }

    pushHearingFees(c.hearingFees, null)
  }

  const total = items.reduce((s, i) => s + i.amount, 0)
  const paid  = items.reduce((s, i) => {
    if (i.amountReceived != null) return s + Math.min(i.amountReceived, i.amount)
    return s + (i.paid ? i.amount : 0)
  }, 0)

  return { total, paid, due: total - paid, items }
}