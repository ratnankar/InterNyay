import { useEffect, useState } from 'react'
import Icon from '../common/Icon'

export default function CaptchaBox({ image, note, busy, onSubmit, onRefresh, onCancel }) {
  const [text, setText] = useState('')
  useEffect(() => { setText('') }, [image])

  return (
    <form className="ecs-captcha" onSubmit={e => { e.preventDefault(); if (!busy && text.trim()) onSubmit(text.trim()) }}>
      {note && <p className="ecs-note ecs-note--error" role="alert">{note}</p>}
      <div className="cnr-captcha">
        <img className="cnr-captcha__img" src={image} alt="CAPTCHA" />
        <button type="button" className="btn-refresh" onClick={onRefresh} disabled={busy} title="New picture" aria-label="New picture">
          <Icon name="refresh" />
        </button>
      </div>
      <input aria-label="CAPTCHA" className="form-input u-mt-10" placeholder="Type the characters shown" maxLength={12} value={text} autoFocus
        autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={busy} onChange={e => setText(e.target.value)} />
      <div className="form-actions">
        <button type="button" className="btn-outline" onClick={onCancel} disabled={busy}>Cancel</button>
        <button type="submit" className="btn-gold" disabled={busy || !text.trim()}>{busy ? 'Fetching…' : 'Submit'}</button>
      </div>
    </form>
  )
}
