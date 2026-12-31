export const SPECIALIZATIONS = [
  'Criminal Law',
  'Civil Law',
  'Civil & Criminal',
  'Family & Matrimonial',
  'Property & Real Estate',
  'Corporate & Commercial',
  'Banking & Finance',
  'Company Law & Insolvency (IBC)',
  'Taxation',
  'Labour & Employment',
  'Service Matters',
  'Consumer Protection',
  'Constitutional & Writ',
  'Intellectual Property',
  'Arbitration & Mediation',
  'Motor Accident Claims',
  'Cyber Law',
]

export const SPECIALIZATION_OTHER = 'Other'

export const SPEC_DELIMITER = ';'
export const SPEC_MAX_LENGTH = 1000

export function parseSpecializations(value) {
  const seen = new Set()
  return String(value || '')
    .split(SPEC_DELIMITER)
    .map(s => s.trim())
    .filter(s => {
      const key = s.toLowerCase()
      if (!s || seen.has(key)) return false
      seen.add(key)
      return true
    })
}

export function joinSpecializations(list) {
  return parseSpecializations((list || []).join(SPEC_DELIMITER)).join('; ')
}
