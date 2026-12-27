// Opens a link or an in-memory (blob) file in a new tab. Returns false if the browser blocked it.
// No "noopener"/"noreferrer" features here: they make window.open always return null, so a blocked
// tab could not be detected, and blob files are unreliable with them in some browsers.
export function openInNewTab(url) {
  const tab = window.open(url, '_blank')
  if (!tab) return false
  // Cut the link back to this page (what "noopener" would have done)
  tab.opener = null
  return true
}

export const BLOCKED_TAB_MESSAGE = 'Your browser blocked the new tab. Allow pop-ups for this site and try again.'
