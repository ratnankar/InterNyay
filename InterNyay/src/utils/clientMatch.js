export const CLIENT_FIELDS = [
  ['Full Name *', 'name', 'text', "Client's full legal name"],
  ['Email', 'email', 'email', 'client@email.com'],
  ['WhatsApp Phone', 'whatsappPhone', 'tel', '+91 XXXXX XXXXX'],
  ['Additional Phone', 'additionalPhone', 'tel', '+91 XXXXX XXXXX'],
  ['Address', 'address', 'text', 'Full address'],
]

function normName(s) {
  return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase()
}

function phoneDigits(p) {
  const d = String(p || '').replace(/\D/g, '')
  return d.length > 10 ? d.slice(-10) : d
}

function clientNames(c) {
  return [c?.name, ...(c?.otherNames || [])].map(normName).filter(Boolean)
}

export function relationText(c) {
  const name = (c?.relationName || '').trim()
  if (!name) return ''
  return `${c.relationType || 'S/o'} ${name}`
}

export function isSameClient(client, form) {
  const names = clientNames(client)
  const typed = normName(form.name)
  if (!typed || !names.includes(typed)) return false
  return normName(client.relationName) === normName(form.relationName)
}

export function findClientMatches(clients, form) {
  const typedNames = [form.name, ...(form.otherNames || [])].map(normName).filter(n => n.length >= 2)
  const phones = [form.whatsappPhone, form.additionalPhone].map(phoneDigits).filter(p => p.length === 10)

  const hits = []
  for (const c of clients || []) {
    const names = clientNames(c)
    const sharesName = typedNames.some(t => names.some(n => n === t || n.includes(t) || t.includes(n)))
    const sharesPhone = phones.length > 0 &&
      [c.whatsappPhone, c.additionalPhone].map(phoneDigits).some(p => p && phones.includes(p))
    if (sharesName || sharesPhone) hits.push({ client: c, exact: isSameClient(c, form) })
  }
  return hits.sort((a, b) => Number(b.exact) - Number(a.exact)).slice(0, 5)
}

export const RELATION_TYPES = [
  ['S/o', 'Son of (S/o)'],
  ['D/o', 'Daughter of (D/o)'],
  ['W/o', 'Wife of (W/o)'],
  ['H/o', 'Husband of (H/o)'],
  ['C/o', 'Care of (C/o)'],
]

export function cleanOtherNames(list, mainName) {
  const out = []
  for (const n of list || []) {
    const t = String(n || '').trim().replace(/\s+/g, ' ')
    if (!t || normName(t) === normName(mainName)) continue
    if (!out.some(x => normName(x) === normName(t))) out.push(t)
  }
  return out
}
