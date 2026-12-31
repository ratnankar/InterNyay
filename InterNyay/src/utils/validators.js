const INDIAN_PHONE_PATTERN = /^(\+91[\s-]?|0)?[6-9]\d{9}$/

export function isValidIndianPhone(value) {
  if (!value) return true
  const compact = String(value).replace(/[\s-]/g, '')
  return INDIAN_PHONE_PATTERN.test(compact)
}

export function indianPhoneError(value, { required = false, label = 'phone number' } = {}) {
  const compact = String(value ?? '').trim()
  if (!compact) return required ? `Enter a ${label}` : null
  return isValidIndianPhone(compact)
    ? null
    : `Enter a valid 10-digit Indian mobile number (optionally with +91)`
}

const EMAIL_PATTERN = /^[^\s@.][^\s@]*@[^\s@.][^\s@]*\.[^\s@]{2,}$/

function isValidEmail(value) {
  if (!value) return true
  return EMAIL_PATTERN.test(String(value).trim())
}

export function emailError(value, { required = false } = {}) {
  const compact = String(value ?? '').trim()
  if (!compact) return required ? 'Enter an email address' : null
  return isValidEmail(compact) ? null : 'Enter a valid email address'
}
