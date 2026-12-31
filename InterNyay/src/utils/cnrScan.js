export function extractCnr(text) {
  const raw = String(text || '').toUpperCase()
  const compact = raw.replace(/[\s-]/g, '')
  if (/^[A-Z]{4}\d{12}$/.test(compact)) return compact
  const inText = raw.match(/\b([A-Z]{4})[\s-]?(\d{2})[\s-]?(\d{6})[\s-]?(\d{4})\b/)
  if (inText) return inText.slice(1).join('')
  const plain = raw.match(/[A-Z]{4}\d{12}/)
  return plain ? plain[0] : null
}
