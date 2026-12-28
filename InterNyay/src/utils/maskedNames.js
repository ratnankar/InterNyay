import { SIDE_ACCUSED, renameInCaseTitle } from '../constants/caseCatalog'

export function isMaskedName(name) {
  return /^[x×*]{3,}([\s.]+[x×*]+)*\.?$/i.test(String(name || '').trim())
}

export function unmaskTitle(title, masked, name, clientSide) {
  const parts = String(title || '').split(/(\s+(?:vs\.?|v\/s|v\.?)\s+)/i)
  if (parts.length !== 3) return renameInCaseTitle(title, masked, name)
  const ours = clientSide === SIDE_ACCUSED ? 2 : 0
  parts[ours] = renameInCaseTitle(parts[ours], masked, name)
  return parts.join('')
}
