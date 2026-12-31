import { CORPORATE_PANEL_LABEL } from '../constants/data'

export function caseClientIds(c) {
  return [c?.clientId, ...(c?.additionalClients || []).map(x => x.id)]
    .filter(id => id != null)
    .map(Number)
}

export function caseHasClient(c, clientId) {
  return caseClientIds(c).includes(Number(clientId))
}

export function clientNameInCase(c, clientId, fallback = '') {
  const map = c?.clientCaseNames || {}
  return map[clientId] || map[String(clientId)] || fallback
}

export function caseClientNames(c, clients = []) {
  const primary = c.clientName
    || clients.find(cl => Number(cl.id) === Number(c.clientId))?.name
    || (c.clientId == null ? '' : 'Unknown')

  const extra = (c.additionalClients || []).map(x =>
    x.name || clients.find(cl => Number(cl.id) === Number(x.id))?.name
  ).filter(Boolean)

  return [primary, ...extra].filter(Boolean)
}

export function caseClientsByNumber(c, clients = []) {
  const withNumber = []
  const missing = []
  caseClientIds(c).forEach(id => {
    const client = clients.find(cl => Number(cl.id) === id)
    const name = client?.name
      || (Number(c.clientId) === id ? c.clientName : (c.additionalClients || []).find(x => Number(x.id) === id)?.name)
      || 'Unknown'
    const entry = { id, name, client }
    const phone = String(client?.whatsappPhone || client?.phone || '').trim()
    if (!client || phone) withNumber.push(entry)
    else missing.push(entry)
  })
  return { withNumber, missing }
}

export function caseClientSubType(c, clientId) {
  return c?.clientSubTypes?.[clientId] || c?.clientSubTypes?.[String(clientId)] || ''
}

export function caseClientLabels(c, clients = []) {
  const primaryName = c.clientName
    || clients.find(cl => Number(cl.id) === Number(c.clientId))?.name
    || (c.clientId == null ? '' : 'Unknown')

  const entries = primaryName ? [{ id: c.clientId, name: primaryName }] : []

  ;(c.additionalClients || []).forEach(x => {
    const name = x.name || clients.find(cl => Number(cl.id) === Number(x.id))?.name
    if (name) entries.push({ id: x.id, name })
  })

  return entries.map(({ id, name }) => {
    const shown = clientNameInCase(c, id, name)
    const subType = caseClientSubType(c, id)
    return subType ? `${shown} (${subType})` : shown
  })
}

function isCorporatePanelClient(client) {
  return String(client?.customLabel || '').trim().toLowerCase() === CORPORATE_PANEL_LABEL.toLowerCase()
}

export function hasCorporatePanelClient(clients = []) {
  return clients.some(isCorporatePanelClient)
}

export function caseHasCorporatePanel(c, clients = []) {
  return caseClientIds(c).some(id =>
    isCorporatePanelClient(clients.find(cl => Number(cl.id) === id))
  )
}

export function caseHasWhatsappNumber(c, clients = []) {
  const known = caseClientIds(c)
    .map(id => clients.find(cl => Number(cl.id) === id))
    .filter(Boolean)

  if (known.some(cl => String(cl.whatsappPhone || '').trim())) return true
  if (known.length < caseClientIds(c).length) return c?.whatsappNumberMissing === false
  return false
}

export function caseClientEntries(c, clients = []) {
  const entries = []
  const primaryId = c?.clientId
  const primaryName = c?.clientName
    || clients.find(cl => Number(cl.id) === Number(primaryId))?.name
    || (primaryId == null ? '' : 'Unknown')

  if (primaryName) entries.push({ id: primaryId, name: primaryName })

  ;(c?.additionalClients || []).forEach(x => {
    const name = x.name || clients.find(cl => Number(cl.id) === Number(x.id))?.name
    if (name) entries.push({ id: x.id, name })
  })

  return entries.map(entry => {
    const client = clients.find(cl => Number(cl.id) === Number(entry.id))
    return {
      ...entry,
      name: clientNameInCase(c, entry.id, entry.name),
      clientName: entry.name,
      subType: caseClientSubType(c, entry.id),
      phone: String(client?.whatsappPhone || client?.phone || '').trim(),
    }
  })
}

export function latestCase(list = []) {
  const key = c => c.filingDate || String(c.createdAt || '').slice(0, 10) || ''
  let best = null
  list.forEach(c => {
    if (!best) { best = c; return }
    const diff = key(c).localeCompare(key(best))
    if (diff > 0 || (diff === 0 && String(c.createdAt || '') > String(best.createdAt || ''))) best = c
  })
  return best
}
