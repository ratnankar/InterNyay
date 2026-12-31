import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { legalForms as legalFormsApi } from '../services/api'
import useOverlayClose from '../hooks/useOverlayClose'
import FormFillWindow from '../components/common/FormFillWindow'
import { getFormFields } from '../utils/legalForms'

import Icon from '../components/common/Icon'
import SearchInput from '../components/common/SearchInput'
import ErrorMessage from '../components/common/ErrorMessage'
import { getErrorMessage } from '../utils/errorMessages'
import ModalPortal from '../components/common/ModalPortal'
export default function LegalForms() {
  const { setDocPreview } = useApp()

  const [forms, setForms] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [downloading, setDownloading] = useState(null)
  const [printing, setPrinting] = useState(null)
  const [opening, setOpening] = useState(null)

  const [fillForm, setFillForm] = useState(null)

  const [search, setSearch] = useState('')
  const query = search.trim().toLowerCase()
  const shownForms = query
    ? forms.filter(f => `${f.name || ''} ${f.description || ''}`.toLowerCase().includes(query))
    : forms

  useEffect(() => { loadForms() }, [])

  async function loadForms() {
    try {
      setLoading(true)
      setError('')
      const data = await legalFormsApi.list()
      setForms(Array.isArray(data) ? data : [])
    } catch (e) {
      console.error('Failed to load legal forms:', e)
      setForms([])
      setError(getErrorMessage(e, 'We could not load the legal forms. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  async function handleDownload(form) {
    try {
      setError('')
      setDownloading(form.id)
      await legalFormsApi.download(form.id, form.name)
    } catch (e) {
      setError(getErrorMessage(e, 'We could not download this form. Please try again.'))
    } finally {
      setDownloading(null)
    }
  }

  async function handleOpen(form) {
    try {
      setError('')
      setOpening(form.id)
      const url = await legalFormsApi.previewBlob(form.id, true)
      setDocPreview({ url, title: form.name || 'Legal Form' })
    } catch (e) {
      setError(getErrorMessage(e, 'We could not open this form. Please try again.'))
    } finally {
      setOpening(null)
    }
  }

  async function handlePrint(form) {
    try {
      setError('')
      setPrinting(form.id)
      await legalFormsApi.print(form.id)
    } catch (e) {
      setError(getErrorMessage(e, 'We could not print this form. Please try again.'))
    } finally {
      setPrinting(null)
    }
  }

  const openFill = form => setFillForm(form)
  const closeFill = () => setFillForm(null)

  const overlayHandlers = useOverlayClose(closeFill, { backdrop: false })

  if (loading) {
    return (
      <div>
        <div className="page-header"><h1 className="page-title">Legal Forms</h1></div>
        <p className="u-muted u-pad-32" role="status">Loading forms…</p>
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Legal Forms</h1>
          <p className="page-subtitle">
            {forms.length} official court forms — open, download or auto-fill from your cases
          </p>
        </div>
      </div>

      <ErrorMessage message={error} />

      {forms.length === 0 && (
        <div className="u-empty-state">
          {error ? (
            <button type="button" className="btn-outline" onClick={loadForms}>Try again</button>
          ) : 'No legal forms are available yet.'}
        </div>
      )}

      {forms.length > 0 && (
        <div className="list-toolbar">
          <SearchInput
            aria-label="Search legal forms"
            placeholder="Search forms by name or description"
            value={search}
            onChange={setSearch}
          />
        </div>
      )}

      {forms.length > 0 && shownForms.length === 0 && (
        <div className="u-empty-state" role="status">No forms match your search.</div>
      )}

      <div className="form-template-grid">
        {shownForms.map(form => {
          const canAutoFill = form.fillable && getFormFields(form).length > 0
          const busyOpen = opening === form.id
          return (
            <div key={form.id} className="form-template-card">
              <div className="form-template-card__header">
                <h3 className="form-template-card__title">{form.name}</h3>
              </div>

              {form.description?.trim() && (
                <p className="form-template-card__desc">{form.description.trim()}</p>
              )}

              <div className="form-template-card__actions">
                {canAutoFill && (
                  <button type="button" className="btn-gold" onClick={() => openFill(form)}>
                    <Icon name="sign" /> Auto fill
                  </button>
                )}

                <div className="form-template-card__row">
                  <button type="button" className="btn-outline" disabled={busyOpen} onClick={() => handleOpen(form)}>
                    {busyOpen ? 'Opening…' : 'Open'}
                  </button>
                  <button type="button" className="btn-outline" disabled={downloading === form.id} onClick={() => handleDownload(form)}>
                    {downloading === form.id ? 'Saving…' : 'Download'}
                  </button>
                  <button type="button" className="btn-outline" disabled={printing === form.id} onClick={() => handlePrint(form)}>
                    {printing === form.id ? 'Printing…' : 'Print'}
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {fillForm && (
        <ModalPortal>
          <div className="overlay" {...overlayHandlers}>
            <FormFillWindow key={fillForm.id} form={fillForm} onClose={closeFill} />
          </div>
        </ModalPortal>
      )}
    </div>
  )
}
