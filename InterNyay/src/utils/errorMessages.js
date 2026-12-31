export const MESSAGES = {
  network:     "We can't reach the server. Check your internet connection and try again.",
  timeout:     'This is taking longer than expected. Please try again.',
  generic:     'Something went wrong. Please try again.',
  server:      'Something went wrong on our end. Please try again in a moment.',
  unavailable: 'This service is temporarily unavailable. Please try again in a few minutes.',
  badRequest:  'Please check the details you entered and try again.',
  session:     'Your session has expired. Please sign in again.',
  forbidden:   "You don't have permission to do that.",
  notFound:    "We couldn't find what you were looking for.",
  conflict:    'This clashes with something that already exists. Please review and try again.',
  tooLarge:    'That file is too large. Please choose a smaller file (up to 50 MB).',
  tooMany:     'Too many attempts. Please wait a moment and try again.',
}

const REWRITES = [
  [/^invalid email or password\.?$/i,           "That email or password isn't right. Please check and try again."],
  [/^email already in use\.?$/i,                'An account with this email already exists. Try signing in instead.'],
  [/^this account has been deactivated\.?$/i,   'This account has been deactivated. Please contact support if you think this is a mistake.'],
  [/^current password is incorrect\.?$/i,       "Your current password isn't correct. Please try again."],
  [/^incorrect password\.?$/i,                  "That password isn't correct. Please try again."],
  [/^incorrect code\.?$/i,                      "That code isn't correct. Check it and try again."],
  [/^invalid advocate code\.?$/i,               "We couldn't find that advocate code. Check it and try again."],
  [/^account not found\.?$/i,                   "We couldn't find an account with that email."],
  [/^file is empty\.?$/i,                       'That file is empty. Please choose a different file.'],
  [/^passwords do not match\.?$/i,              "The passwords don't match. Please enter them again."],
  [/^you do not have permission to do that\.?$/i, MESSAGES.forbidden],
]

const EMPTY_MESSAGES = /^(not found|bad request|something went wrong|unauthorized|forbidden|internal server error|error)\.?$/i

const TECHNICAL = /\bHTTP \d{3}\b|\b(undefined|null|NaN)\b|exception|stack ?trace|SyntaxError|TypeError|ReferenceError|RangeError|Unexpected (token|end)|\bJSON\b|\bat [\w$.]+\(|\.java\b|\.jsx?\b|mongo|\bsql\b|jdbc|\[object |ECONN|CORS|status code|\bnull ?pointer|Failed to fetch|NetworkError|Load failed/i

function humanizeField(field) {
  const last = field.split('.').pop()
  const words = last.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function cleanServerMessage(raw) {
  if (typeof raw !== 'string') return ''
  let text = raw.trim()

  if (!text || text.length > 240 || EMPTY_MESSAGES.test(text) || TECHNICAL.test(text)) return ''

  text = text.replace(/(^|,\s)([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*):\s/g,
    (_, pre, field) => `${pre}${humanizeField(field)}: `)

  for (const [pattern, friendly] of REWRITES) {
    if (pattern.test(text)) return friendly
  }
  return text
}

export class ApiError extends Error {
  constructor(message, { status = 0, technical = '' } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.technical = technical
  }
}

export function makeApiError(status, serverMessage = '', { signedIn = true } = {}) {
  const clean = cleanServerMessage(serverMessage)
  let message

  if (status >= 500) {
    message = status === 503 ? MESSAGES.unavailable : MESSAGES.server
  } else if (status === 401) {
    message = clean || (signedIn ? MESSAGES.session : MESSAGES.generic)
  } else if (status === 403) {
    message = clean || MESSAGES.forbidden
  } else if (status === 404) {
    message = clean || MESSAGES.notFound
  } else if (status === 409) {
    message = clean || MESSAGES.conflict
  } else if (status === 413) {
    message = MESSAGES.tooLarge
  } else if (status === 408 || status === 504) {
    message = MESSAGES.timeout
  } else if (status === 429) {
    message = MESSAGES.tooMany
  } else if (status === 400 || status === 422) {
    message = clean || MESSAGES.badRequest
  } else {
    message = clean || MESSAGES.generic
  }

  console.error(`[API ${status}]`, serverMessage || '(no message)')
  return new ApiError(message, { status, technical: String(serverMessage || '') })
}

export function makeNetworkError(cause) {
  console.error('[API network error]', cause)
  return new ApiError(MESSAGES.network, { status: 0, technical: String(cause?.message || cause || '') })
}

export function getErrorMessage(err, fallback = MESSAGES.generic) {
  if (err instanceof ApiError) return err.message

  if (err?.name === 'AbortError') return MESSAGES.timeout

  const raw = typeof err === 'string' ? err : err?.message || ''

  if (/failed to fetch|networkerror|load failed/i.test(raw)) {
    console.error('[network error]', err)
    return MESSAGES.network
  }

  if (raw && raw.length <= 160 && !TECHNICAL.test(raw)) return raw

  if (raw) console.error('[error]', err)
  return fallback
}
