const TITLE = /^(?:adv|advocate|dr|mr|mrs|ms|miss|mx|shri|shree|sri|smt|smti|kum|kumari|prof|professor|hon|hony|hon'?ble|honourable|honorable|justice|er|ca|cs|capt|captain|col|colonel|cmdr|commander|lt|lieutenant|maj|major|gen|general|brig|brigadier|sgt|sergeant|insp|inspector|asst|assistant|dep|deputy)\.?$/i

const INITIAL = /^(?:\p{L}\.)+\p{L}?\.?$|^\p{L}\.?$/u

const RELATION = /^(?:s|d|w|c)\/o\.?$/i

function stripInvisible(text) {
  return text.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
}

function cleanPart(part) {
  return stripInvisible(part).replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '')
}

export function greetingName(full) {
  const parts = String(full ?? '')
    .normalize('NFC')
    .split(/\s+/)
    .map(raw => ({ raw: stripInvisible(raw), clean: cleanPart(raw) }))
    .filter(part => part.clean)

  const titles = []
  while (parts.length && TITLE.test(parts[0].clean)) titles.push(parts.shift().raw)

  let first = ''
  for (const part of parts) {
    if (RELATION.test(part.clean)) return ''
    if (INITIAL.test(part.clean) || TITLE.test(part.clean)) continue
    first = part.clean
    break
  }
  if (!first) return ''
  return [...titles, first].join(' ')
}
