// Builds src/styles/theme/dark.generated.css from the app's own stylesheets.
//
// For every rule that sets a light background, a light border or a dark text colour with a fixed colour value,
// it writes a matching rule scoped to  html[data-theme="dark"]  with the colour moved to the dark side
// (same hue, lightness flipped). Colours that come from design tokens (--color-surface, --color-text, ...) are NOT
// handled here: they are re-pointed once, by hand, in dark.css.
//
// Run after changing colours in the stylesheets:   npm run dark:gen
import fs from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'

const SRC = path.resolve('src')
const OUT = path.join(SRC, 'styles/theme/dark.generated.css')
const SKIP_FILES = new Set(['dark.generated.css', 'dark.css'])
// Pages that are designed on their own (always light): landing page and sign-in
const SKIP_SELECTOR = /(^|[^\w-])\.(lx|lp|auth|landing)(-|_|\b)|\.lx\b|\.auth-|\.landing|\.lp-/

// ---------- colour helpers ----------
function parseColor(str) {
  str = str.trim().toLowerCase()
  let m
  if ((m = str.match(/^#([0-9a-f]{3,8})$/))) {
    let h = m[1]
    if (h.length === 3 || h.length === 4) h = [...h].map(c => c + c).join('')
    if (h.length !== 6 && h.length !== 8) return null
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 }
  }
  if ((m = str.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/))) {
    let a = 1
    if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
    return { r: +m[1], g: +m[2], b: +m[3], a }
  }
  if (str === 'white') return { r: 255, g: 255, b: 255, a: 1 }
  if (str === 'black') return { r: 0, g: 0, b: 0, a: 1 }
  return null
}
function toHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0, s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
  }
  return { h, s, l }
}
function fromHsl({ h, s, l }) {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let [r, g, b] = [0, 0, 0]
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) }
}
const hex = ({ r, g, b }, a = 1) => {
  const h = n => n.toString(16).padStart(2, '0')
  return a < 1 ? `rgba(${r}, ${g}, ${b}, ${+a.toFixed(2)})` : `#${h(r)}${h(g)}${h(b)}`
}

// Near-grey colours get the app's blue tint, so cards match the navy-tinted tokens instead of looking neutral grey
function tint({ h, s }) {
  return s < 0.1 ? { h: 218, s: 0.3 } : { h, s: Math.min(s, 0.45) * 0.85 }
}
// light surface -> dark surface (white = the lightest dark card)
function darkSurface(c) {
  const hsl = toHsl(c)
  const nl = 0.07 + Math.max(0, hsl.l - 0.7) / 0.3 * 0.055
  return hex(fromHsl({ ...tint(hsl), l: nl }), c.a)
}
// light line -> dark line
function darkLine(c) {
  const hsl = toHsl(c)
  const nl = 0.15 + Math.max(0, hsl.l - 0.7) / 0.3 * 0.04
  return hex(fromHsl({ ...tint(hsl), l: nl }), c.a)
}
// dark text -> light text
function lightText(c) {
  const { h, s, l } = toHsl(c)
  const nl = Math.min(0.9, 0.92 - 0.8 * l)
  return hex(fromHsl({ h, s: Math.min(s, 0.75), l: nl }), c.a)
}

const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b/g
const isLightSurface = c => c.a >= 0.85 && toHsl(c).l > 0.78
const isLightLine = c => c.a >= 0.9 && toHsl(c).l > 0.72
const isDarkText = c => c.a >= 0.85 && toHsl(c).l < 0.5

// Tokens that hold a dark colour and are used for TEXT (not for navy panels)
const DARK_TOKENS_TEXT = /var\(--(color-navy-mid|color-navy|sk-ink|sk-blue)\s*(?:,[^)]*)?\)/
const TEXT_TOKEN_REPLACEMENT = { 'color-navy': '#eef2f9', 'sk-ink': '#eef2f9', 'color-navy-mid': '#c7d3ea', 'sk-blue': '#a9bfe8' }

function mapColors(value, fn) {
  let changed = false
  // Colours inside var(--token, fallback) are left alone: the token itself is re-pointed in dark.css
  const keep = []
  const masked = value.replace(/var\((?:[^()]|\([^()]*\))*\)/g, m => { keep.push(m); return `\u0000${keep.length - 1}\u0000` })
  const out = masked.replace(COLOR_RE, tok => {
    const c = parseColor(tok)
    if (!c) return tok
    const n = fn(c)
    if (n && n !== tok) { changed = true; return n }
    return tok
  })
  return changed ? out.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]) : null
}

// Does this rule paint a dark or coloured fill (gold button, navy header, badge)? Then its text colour stays as written.
function paintsOwnFill(rule) {
  let flag = false
  rule.walkDecls(/^background/, d => {
    const v = d.value
    // Soft gold tints (--color-gold-light, --grad-gold-soft) are light in light mode and a faint wash in dark mode, so text on them is flipped
    if (/var\(--(grad-gold(?![\w-])|color-gold(?![\w-])|sk-ink|color-navy|sk-blue|color-navy-mid|color-active|color-pending|color-critical|color-onhold|color-closed)/.test(v)) flag = true
    if (/gradient\(/.test(v) && !/gradient\([^)]*(#fff|#f[0-9a-f]{2,5}\b|white)/i.test(v)) flag = true
    const cols = v.match(COLOR_RE) || []
    for (const t of cols) {
      const c = parseColor(t)
      if (c && c.a >= 0.5 && !isLightSurface(c)) flag = true
    }
  })
  return flag
}

// ---------- walk the stylesheets in import order ----------
function importOrder() {
  const idx = fs.readFileSync(path.join(SRC, 'index.css'), 'utf8')
  const files = []
  const seen = new Set()
  const visit = (file, from) => {
    const real = path.resolve(path.dirname(from), file)
    if (seen.has(real) || !fs.existsSync(real)) return
    seen.add(real)
    files.push(real)
  }
  for (const m of idx.matchAll(/@import\s+['"](\.[^'"]+\.css)['"]/g)) visit(m[1], path.join(SRC, 'index.css'))
  return files.filter(f => !SKIP_FILES.has(path.basename(f)) && !f.endsWith('interaction.css'))
}

function scopeSelector(sel) {
  sel = sel.trim()
  if (!sel || SKIP_SELECTOR.test(sel)) return null
  if (/^:root\b/.test(sel)) return null
  if (/^html\b/.test(sel)) return 'html[data-theme="dark"]' + sel.slice(4)
  return 'html[data-theme="dark"] ' + sel
}

function declsFor(rule) {
  const out = []
  const ownFill = paintsOwnFill(rule)
  // Gradient headings (background-clip: text) keep their own look: rewriting the background would reset the clip
  let clipText = false
  rule.walkDecls(/background-clip$/, d => { if (/text/.test(d.value)) clipText = true })
  rule.walkDecls(d => {
    const prop = d.prop.toLowerCase()
    const imp = d.important ? ' !important' : ''
    let v = null
    if (/^background(-color|-image)?$/.test(prop)) {
      if (clipText || /url\(/.test(d.value)) return
      v = mapColors(d.value, c => (isLightSurface(c) ? darkSurface(c) : null))
    } else if (/^border(-top|-right|-bottom|-left|-inline|-block)?(-color)?$/.test(prop) || /^outline(-color)?$/.test(prop)) {
      v = mapColors(d.value, c => (isLightLine(c) ? darkLine(c) : null))
    } else if (prop === 'color' || prop === '-webkit-text-fill-color') {
      if (ownFill) return
      const t = d.value.match(DARK_TOKENS_TEXT)
      if (t) v = TEXT_TOKEN_REPLACEMENT[t[1]]
      else v = mapColors(d.value, c => (isDarkText(c) ? lightText(c) : null))
    } else if (prop.startsWith('--') && /^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))$/.test(d.value.trim())) {
      // Colour variables set on a class (for example --alert-bg on an error box)
      const c = parseColor(d.value)
      if (c) {
        if (/(bg|surface|fill)/.test(prop) && isLightSurface(c)) v = darkSurface(c)
        else if (/(border|line)/.test(prop) && isLightLine(c)) v = darkLine(c)
        else if (/(text|ink)/.test(prop) && isDarkText(c)) v = lightText(c)
      }
    } else if (prop === 'fill' || prop === 'stroke') {
      if (ownFill) return
      v = mapColors(d.value, c => (isDarkText(c) ? lightText(c) : null))
    }
    if (v) out.push(`${prop}: ${v}${imp};`)
  })
  return out
}

let ruleCount = 0
function buildRules(container, indent = '') {
  let css = ''
  container.each(node => {
    if (node.type === 'rule') {
      if (node.parent && node.parent.type === 'atrule' && /keyframes|font-face|property/.test(node.parent.name)) return
      const decls = declsFor(node)
      if (!decls.length) return
      const sels = node.selectors.map(scopeSelector).filter(Boolean)
      if (!sels.length) return
      css += `${indent}${sels.join(',\n' + indent)} { ${decls.join(' ')} }\n`
      ruleCount++
    } else if (node.type === 'atrule') {
      if (/keyframes|font-face|property|import|charset|layer$/.test(node.name) && !node.nodes) return
      if (/keyframes|font-face|property/.test(node.name)) return
      if (node.nodes) {
        const inner = buildRules(node, indent + '  ')
        if (inner.trim()) css += `${indent}@${node.name} ${node.params} {\n${inner}${indent}}\n`
      }
    }
  })
  return css
}

let body = ''
for (const file of importOrder()) {
  const root = postcss.parse(fs.readFileSync(file, 'utf8'), { from: file })
  const part = buildRules(root)
  if (process.env.DEBUG_DARK) console.log(path.relative(SRC, file), part.split('\n').length)
  if (part.trim()) body += `\n/* ${path.relative(SRC, file)} */\n${part}`
}

const header = `/* GENERATED by scripts/gen-dark-theme.mjs. Do not edit by hand: run  npm run dark:gen  after changing colours.
   Hand-made dark rules and the colour tokens live in dark.css. */\n`
fs.writeFileSync(OUT, header + body)
console.log(`dark theme: ${ruleCount} rules, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB -> ${path.relative(process.cwd(), OUT)}`)
