export function braceLayout({ width, parent, start, end }) {
  if (!width) return ''
  const clamp = value => Math.round(Math.max(1, Math.min(value, width - 1)))
  const tip = clamp(parent)
  const left = Math.min(clamp(start), tip)
  const right = Math.max(clamp(end), tip)
  const inRadius = Math.min(6, (tip - left) / 2)
  const outRadius = Math.min(6, (right - tip) / 2)
  return [
    `M${left} 13`,
    `Q${left} 7 ${left + inRadius} 7`,
    `H${tip - inRadius}`,
    `Q${tip} 7 ${tip} 1`,
    `Q${tip} 7 ${tip + outRadius} 7`,
    `H${right - outRadius}`,
    `Q${right} 7 ${right} 13`
  ].join(' ')
}
