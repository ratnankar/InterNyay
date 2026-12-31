export function caseNatureOf(c) {
  return c?.caseNature || c?.type || ''
}

export function caseTypeLabel(c) {
  const parts = [caseNatureOf(c), c?.reliefSought, c?.caseType].filter(Boolean)

  return parts
    .filter((p, i) => parts.findIndex(q => q.toLowerCase() === p.toLowerCase()) === i)
    .join(' • ')
}
