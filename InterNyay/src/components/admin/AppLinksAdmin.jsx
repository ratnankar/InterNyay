import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../../context/AppContext'
import api from '../../services/api'
import useAppLinks from '../../hooks/useAppLinks'
import { MOBILE_APPS, LINK_FIELDS, linkError } from '../../constants/appLinks'
import { getErrorMessage } from '../../utils/errorMessages'

const toForm = link => Object.fromEntries(LINK_FIELDS.map(f => [f.key, link?.[f.key] || '']))

const isChanged = (form, saved) => LINK_FIELDS.some(f => form[f.key].trim() !== saved[f.key])

export default function AppLinksAdmin() {
  const { addToast } = useApp()
  const [saved, setSaved] = useState(null)
  const [forms, setForms] = useState({})
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const toSaved = list => Object.fromEntries(MOBILE_APPS.map(app => [app.id, toForm(list.find(l => l.appId === app.id))]))

  const load = useCallback(async () => {
    setError('')
    try {
      const next = toSaved(await api.admin.appLinks.list())
      setSaved(next)
      setForms(next)
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load the app links'))
    }
  }, [])

  useEffect(() => { load() }, [load])

  function patch(appId, key, value) {
    setForms(all => ({ ...all, [appId]: { ...all[appId], [key]: value } }))
    setErrors(all => ({ ...all, [appId]: { ...all[appId], [key]: '' } }))
  }

  async function save(event, app) {
    event.preventDefault()
    const form = forms[app.id]
    const found = Object.fromEntries(LINK_FIELDS.map(f => [f.key, linkError(form[f.key])]))
    if (Object.values(found).some(Boolean)) {
      setErrors(all => ({ ...all, [app.id]: found }))
      addToast('Fix the highlighted links before saving', 'error')
      return
    }
    setBusy(app.id)
    try {
      const body = Object.fromEntries(LINK_FIELDS.map(f => [f.key, form[f.key].trim()]))
      const list = await api.admin.appLinks.save(app.id, body)
      const next = toSaved(list)
      useAppLinks.publish(list)
      setSaved(next)
      setForms(all => ({ ...all, [app.id]: next[app.id] }))
      addToast(`${app.name} links saved`)
    } catch (e) {
      addToast(getErrorMessage(e, 'Save failed'), 'error')
    } finally {
      setBusy('')
    }
  }

  if (error) {
    return (
      <p className="admin__hint admin__hint--error">
        {error} <button type="button" className="btn-outline btn-outline--sm" onClick={load}>Retry</button>
      </p>
    )
  }

  if (!saved) return <p className="admin__empty">Loading…</p>

  return (
    <>
      <p className="admin__hint">
        These are the download buttons on the home page and in Profile. Leave a box empty to show “coming soon”.
        A Google Play link replaces the APK button.
      </p>
      <div className="app-links-grid">
        {MOBILE_APPS.map(app => (
          <form key={app.id} className="card app-links" onSubmit={event => save(event, app)} noValidate>
            <div className="app-links__head">
              <img className="app-links__logo" src={app.logo} alt="" width="36" height="36" />
              <h3 className="app-links__title">{app.name}</h3>
            </div>
            {LINK_FIELDS.map(field => {
              const message = errors[app.id]?.[field.key]
              const address = saved[app.id][field.key]
              return (
                <div key={field.key} className="form-group">
                  <label className="form-label" htmlFor={`${app.id}-${field.key}`}>{field.label}</label>
                  <input
                    id={`${app.id}-${field.key}`}
                    type="url"
                    className={`form-input${message ? ' form-input--error' : ''}`}
                    value={forms[app.id][field.key]}
                    maxLength={500}
                    placeholder="https://"
                    autoComplete="off"
                    spellCheck="false"
                    onChange={event => patch(app.id, field.key, event.target.value)}
                  />
                  {message && <p className="admin__hint admin__hint--error">{message}</p>}
                  {address && <a className="qa-link app-links__open" href={address} target="_blank" rel="noopener noreferrer">Open saved link</a>}
                </div>
              )
            })}
            <div className="app-links__actions">
              <button type="submit" className="btn-gold" disabled={busy === app.id || !isChanged(forms[app.id], saved[app.id])}>
                {busy === app.id ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        ))}
      </div>
    </>
  )
}
