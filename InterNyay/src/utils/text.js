export const pad2 = n => String(n).padStart(2, '0')

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`

export const orEmpty = v => (v == null ? '' : String(v))

export const numberOrNull = v => (v === '' || v === null || v === undefined ? null : Number(v))

export const cleanCnr = text => String(text || '').toUpperCase().replace(/[\s-]/g, '')

export const withCurrent = (list, value) => (value && !list.includes(value) ? [...list, value] : list)

export const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

export const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

export const NON_TEXT_INPUTS = ['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'image', 'hidden']
