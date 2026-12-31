export function printLight() {
  const root = document.documentElement
  let restore = false

  window.addEventListener('beforeprint', () => {
    if (root.getAttribute('data-theme') !== 'dark') return
    restore = true
    root.removeAttribute('data-theme')
  })

  window.addEventListener('afterprint', () => {
    if (!restore) return
    restore = false
    root.setAttribute('data-theme', 'dark')
  })
}
