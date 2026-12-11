// Light / dark theme for the signed-in app.
// The choice is kept in this browser (localStorage). Light stays the default, so nothing changes until someone switches.
// The landing and sign-in pages are always light: the theme is only applied while the signed-in layout is on screen.

const KEY = 'internyay_theme'

export function getTheme() {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(KEY, theme === 'dark' ? 'dark' : 'light')
  } catch { /* storage unavailable: the choice lasts until the page is closed */ }
}

// Puts the theme on the page (and the phone's browser bar colour). Pass '' to go back to the plain light page.
export function applyTheme(theme) {
  const root = document.documentElement
  const changing = (theme === 'dark') !== (root.getAttribute('data-theme') === 'dark')
  if (changing && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-fade')
    setTimeout(() => root.classList.remove('theme-fade'), 350)
  }
  if (theme === 'dark') root.setAttribute('data-theme', 'dark')
  else root.removeAttribute('data-theme')
}
