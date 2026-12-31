import { useState } from 'react'

import Icon from './Icon'
export default function PasswordInput({ className = '', showToggle = true, ...rest }) {
  const [shown, setShown] = useState(false)

  return (
    <div className={`password-field${showToggle ? '' : ' password-field--no-toggle'}`}>
      <input
        {...rest}
        type={showToggle && shown ? 'text' : 'password'}
        className={`password-field__input ${className}`.trim()}
      />
      {showToggle && (
        <button
          type="button"
          className="password-field__toggle"
          onClick={() => setShown(s => !s)}
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
        >
          {shown ? <Icon name="eye-off" /> : <Icon name="eye" />}
        </button>
      )}
    </div>
  )
}
