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
  } catch {}
}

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
