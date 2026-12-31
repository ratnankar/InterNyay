export const HOLIDAY_COURTS = [
  { value: 'DISTRICT', label: 'District Court' },
  { value: 'HIGH',     label: 'High Court' },
  { value: 'BOTH',     label: 'Both' },
]

export function holidayCourtOf(holiday) {
  const value = String(holiday?.courtType || '').toUpperCase()
  return HOLIDAY_COURTS.some(c => c.value === value) ? value : 'BOTH'
}

export function holidayCourtLabel(holiday) {
  const value = holidayCourtOf(holiday)
  return HOLIDAY_COURTS.find(c => c.value === value).label
}

export function holidayCourtClass(holiday) {
  return holidayCourtOf(holiday).toLowerCase()
}
