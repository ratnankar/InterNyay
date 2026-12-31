let host = null

export function registerConfirmHost(fn) {
  host = fn
  return () => { if (host === fn) host = null }
}

function normalise(input) {
  const o = typeof input === 'string' ? { message: input } : { ...(input || {}) }
  const message = String(o.message ?? '')
  const first = message.trim().split(/\s+/)[0].replace(/[^a-z]/gi, '')
  const destructive = /^(delete|remove|deactivate)$/i.test(first)
  const danger = o.danger ?? destructive
  const verb = destructive ? first[0].toUpperCase() + first.slice(1).toLowerCase() : ''
  return {
    message,
    danger,
    title: o.title || (destructive ? `${verb} this?` : 'Please confirm'),
    confirmLabel: o.confirmLabel || (destructive ? verb : 'Confirm'),
    cancelLabel: o.cancelLabel || 'Cancel',
  }
}

export function confirmDialog(input) {
  const opts = normalise(input)
  if (!host) return Promise.resolve(window.confirm(opts.message))
  return host(opts)
}
