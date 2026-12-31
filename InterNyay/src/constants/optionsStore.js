import { useSyncExternalStore } from 'react'
import { publicApi } from '../services/api'
import { CLIENT_TYPES, CLIENT_LABELS, DOCUMENT_TYPES, CLIENT_DOCUMENT_TYPES, MISC_APPLICATION_CHOICES } from './data'
import { SPECIALIZATIONS } from './specializations'
import { CONTACT_CATEGORIES } from './contact'
import { CONSUMER_PECUNIARY_OPTIONS, DRT_AMOUNT_OPTIONS } from './jurisdiction'
import { setCaseCatalog } from './caseCatalog'

const fill = (target, items) => { target.length = 0; target.push(...items) }

let version = 0
let lastJson = ''
const listeners = new Set()
const subscribe = l => { listeners.add(l); return () => listeners.delete(l) }
export const useOptionsVersion = () => useSyncExternalStore(subscribe, () => version)

export function applyOptions(data) {
  if (!data || typeof data !== 'object') return
  const json = JSON.stringify(data)
  const changed = json !== lastJson
  lastJson = json

  const has = key => Array.isArray(data[key])
  const values = key => data[key].map(o => o.value)

  if (has('CLIENT_TYPE'))           fill(CLIENT_TYPES, data.CLIENT_TYPE.map(o => [o.value, o.label]))
  if (has('CLIENT_LABEL'))          fill(CLIENT_LABELS, values('CLIENT_LABEL'))
  if (has('DOCUMENT_TYPE'))         fill(DOCUMENT_TYPES, values('DOCUMENT_TYPE'))
  if (has('CLIENT_DOCUMENT_TYPE'))  fill(CLIENT_DOCUMENT_TYPES, values('CLIENT_DOCUMENT_TYPE'))
  if (has('MISC_APPLICATION_TYPE')) fill(MISC_APPLICATION_CHOICES, values('MISC_APPLICATION_TYPE'))
  if (has('SPECIALIZATION'))        fill(SPECIALIZATIONS, values('SPECIALIZATION'))
  if (has('CONTACT_CATEGORY'))      fill(CONTACT_CATEGORIES, values('CONTACT_CATEGORY'))
  if (has('CONSUMER_PECUNIARY'))    fill(CONSUMER_PECUNIARY_OPTIONS, data.CONSUMER_PECUNIARY.map(o => ({ id: o.value, label: o.label })))
  if (has('DRT_AMOUNT'))            fill(DRT_AMOUNT_OPTIONS, data.DRT_AMOUNT.map(o => ({ id: o.value, label: o.label })))

  if (has('CASE_RELIEF') && has('CASE_TYPE')) setCaseCatalog(data.CASE_RELIEF, data.CASE_TYPE)

  if (changed) { version += 1; listeners.forEach(l => l()) }
}

export async function loadOptions(timeoutMs = 5000) {
  try {
    const data = await Promise.race([
      publicApi.options(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ])
    applyOptions(data)
    return true
  } catch {
    return false
  }
}
