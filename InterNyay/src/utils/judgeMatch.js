const NAME_NOISE = new Set([
  'sh', 'shri', 'smt', 'smti', 'ms', 'mrs', 'mr', 'dr', 'ld', 'hon', 'ble', 'honble',
  'justice', 'judge', 'the', 'dj', 'adj', 'asj', 'cmm', 'acmm', 'mm', 'cj', 'jj',
])

const TRAILING_NUMERAL = /.*[\s\-(]+([ivx]{1,4})\s*\)?\s*$/

function numeralSuffix(name) {
  const m = TRAILING_NUMERAL.exec(String(name ?? '').trim().toLowerCase())
  return m ? m[1] : null
}

function nameTokens(name, numeral) {
  const plain = String(name ?? '').normalize('NFD').replace(/\p{M}/gu, '')
  const tokens = plain.toLowerCase().split(/[^a-z]+/).filter(t => t && !NAME_NOISE.has(t))
  if (numeral && tokens.length && tokens[tokens.length - 1] === numeral) tokens.pop()
  return tokens
}

function tokenMatch(a, b) {
  if (a === b) return true
  if (a.length === 1) return b.startsWith(a)
  if (b.length === 1) return a.startsWith(b)
  return false
}

function pairsUp(first, second) {
  const left = [...second]
  for (const t of first) {
    const i = left.findIndex(o => tokenMatch(t, o))
    if (i < 0) return false
    left.splice(i, 1)
  }
  return true
}

export function sameJudge(a, b) {
  const numA = numeralSuffix(a)
  const numB = numeralSuffix(b)
  if (numA !== numB) return false

  const first = nameTokens(a, numA)
  const second = nameTokens(b, numB)
  if (!first.length || !second.length) return false

  const small = first.length <= second.length ? first : second
  const large = small === first ? second : first

  if (small.length === 1) {
    if (large.length !== 1 || small[0].length < 2 || small[0] !== large[0]) return false
  } else if (small.filter(t => t.length > 1 && large.includes(t)).length < 2) {
    return false
  }

  if (small.length === large.length) return pairsUp(small, large)

  return false
}

export function nameSearchMatches(query, name) {
  const typed = nameTokens(query, null)
  if (!typed.length) return false

  const words = nameTokens(name, numeralSuffix(name))
  const left = [...words]
  for (const t of typed) {
    const i = left.findIndex(w => w.startsWith(t))
    if (i < 0) return false
    left.splice(i, 1)
  }
  return true
}
