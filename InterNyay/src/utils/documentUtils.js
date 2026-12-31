import { formatDisplayDate } from './dateUtils'

export function isOrderDocument(doc) {
  return String(doc?.type || doc?.docType || '').trim().toLowerCase() === 'order'
}

function orderDateOf(doc) {
  const saved = String(doc?.orderDate || '').slice(0, 10)
  if (/^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved

  const fromName = String(doc?.name || '').match(/^Order\s*[—–-]\s*(\d{4}-\d{2}-\d{2})$/)
  return fromName ? fromName[1] : ''
}

export function documentTitle(doc) {
  if (!doc) return 'Document'

  if (isOrderDocument(doc)) {
    const date = orderDateOf(doc)
    return date ? `Order - ${formatDisplayDate(date)}` : 'Order'
  }

  const name = String(doc.name || '').trim()
  if (name) return name

  const type = String(doc.type || doc.docType || '').trim()

  return type && type.toLowerCase() !== 'other' ? type : 'Document'
}

export function documentTypeLabel(doc) {
  if (!doc || isOrderDocument(doc) || isEvidenceDocument(doc)) return ''
  if (isMiscDocument(doc)) return MISC_ROLE_LABEL[doc.miscRole] || 'Misc. Application'
  const type = String(doc.type || doc.docType || '').trim()
  return type && type.toLowerCase() !== 'other' ? type : ''
}

export function downloadNameOf(doc) {
  const original = String(doc?.fileName || '').trim()
  const name = String(doc?.name || '').trim().replace(/[\\/:*?"<>|]/g, '_')
  if (!name) return original || 'document'

  const dot = original.lastIndexOf('.')
  const ext = dot > 0 && dot < original.length - 1 ? original.slice(dot) : ''
  return ext && !name.toLowerCase().endsWith(ext.toLowerCase()) ? `${name}${ext}` : name
}

const EVIDENCE_PREFIX = 'Evidence - '

export function isEvidenceDocument(doc) {
  return String(doc?.type || doc?.docType || '').startsWith(EVIDENCE_PREFIX)
}

export function evidenceOwnerOf(doc) {
  if (!isEvidenceDocument(doc)) return ''
  return String(doc.type || doc.docType || '').slice(EVIDENCE_PREFIX.length)
}

export function evidenceTitle(doc) {
  if (!doc) return 'Evidence'
  return doc.name && String(doc.name).trim() ? doc.name : 'Evidence'
}

export function isMiscDocument(doc) {
  return doc?.miscApplicationId != null
}

const MISC_ROLE_LABEL = { APPLICATION: 'Application', ORDER: 'Order', ADDITIONAL: 'Additional document' }
const MISC_ROLE_RANK = { APPLICATION: 0, ORDER: 1, ADDITIONAL: 2 }

export function groupMiscDocuments(docs) {
  const groups = new Map()
  ;(docs || []).filter(isMiscDocument).forEach(d => {
    if (!groups.has(d.miscApplicationId)) {
      groups.set(d.miscApplicationId, { id: d.miscApplicationId, name: d.miscApplicationName || 'Misc. Application', docs: [] })
    }
    groups.get(d.miscApplicationId).docs.push(d)
  })
  return [...groups.values()].map(g => ({
    ...g,
    docs: [...g.docs].sort((a, b) => (MISC_ROLE_RANK[a.miscRole] ?? 3) - (MISC_ROLE_RANK[b.miscRole] ?? 3)),
  }))
}
