import { useRef, useState } from 'react'
import Icon from './Icon'

const PIN_LENGTH = 4

export default function PinInput({
  value = '',
  onChange,
  onComplete,
  onEnter,
  showToggle = true,
  disabled = false,
  autoFocus = false,
  label = 'PIN',
}) {
  const boxes = useRef([])
  const lengthRef = useRef(value.length)
  lengthRef.current = value.length
  const [shown, setShown] = useState(false)

  const digits = Array.from({ length: PIN_LENGTH }, (_, i) => value[i] || '')

  function focusBox(i) {
    boxes.current[Math.max(0, Math.min(PIN_LENGTH - 1, i))]?.focus()
  }

  function nextGroupBox(from) {
    const scope = from.closest('.card, .modal, form') || document
    const all = [...scope.querySelectorAll('.pin-input__box:not(:disabled)')]
    return all.find(b => !from.closest('.pin-input').contains(b) && (from.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)) || null
  }

  function focusNextGroup(from) {
    nextGroupBox(from)?.focus()
  }

  function update(next) {
    lengthRef.current = next.length
    onChange(next)
    if (next.length !== PIN_LENGTH) return
    if (onComplete) return onComplete(next)

    const last = boxes.current[PIN_LENGTH - 1]
    const nextBox = last && nextGroupBox(last)
    if (nextBox) {
      const group = nextBox.closest('.pin-input')
      const empty = ![...group.querySelectorAll('.pin-input__box')].some(b => b.value)
      if (empty) nextBox.focus()
    }
  }

  function handleChange(i, e) {
    const typed = e.target.value.replace(/\D/g, '')

    if (!typed) {
      update(value.slice(0, i) + value.slice(i + 1))
      return
    }

    const next = typed.length === 1
      ? (value.slice(0, i) + typed + value.slice(i + 1)).slice(0, PIN_LENGTH)
      : (value.slice(0, i) + typed).slice(0, PIN_LENGTH)

    update(next)
    if (next.length < PIN_LENGTH) focusBox(typed.length === 1 ? i + 1 : next.length)
  }

  function handleKeyDown(i, e) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault()
      update(value.slice(0, i - 1) + value.slice(i))
      focusBox(i - 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focusBox(i - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      focusBox(i + 1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (value.length !== PIN_LENGTH) return
      if (onEnter) onEnter()
      else if (onComplete) onComplete(value)
      else focusNextGroup(e.currentTarget)
    }
  }

  function handlePaste(e) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, PIN_LENGTH)
    if (!pasted) return
    e.preventDefault()
    update(pasted)
    if (pasted.length < PIN_LENGTH) focusBox(pasted.length)
  }

  return (
    <div className="pin-input" role="group" aria-label={label} onPaste={handlePaste}>
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={el => { boxes.current[i] = el }}
          className={`pin-input__box${digit ? ' pin-input__box--filled' : ''}`}
          type={shown ? 'text' : 'password'}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          maxLength={PIN_LENGTH}
          aria-label={`${label}, digit ${i + 1} of ${PIN_LENGTH}`}
          value={digit}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          onChange={e => handleChange(i, e)}
          onKeyDown={e => handleKeyDown(i, e)}
          onFocus={e => {
            if (i > lengthRef.current) focusBox(lengthRef.current)
            else e.target.select()
          }}
        />
      ))}

      {showToggle && (
        <button
          type="button"
          className="pin-input__toggle"
          tabIndex={-1}
          disabled={disabled}
          onMouseDown={e => e.preventDefault()}
          onClick={() => setShown(v => !v)}
          aria-label={shown ? 'Hide PIN' : 'Show PIN'}
          aria-pressed={shown}
        >
          {shown ? <Icon name="eye-off" /> : <Icon name="eye" />}
        </button>
      )}
    </div>
  )
}
