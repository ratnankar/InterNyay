import { useEffect, useState } from 'react'
import { useApp } from '../../context/AppContext'
import useOverlayClose from '../../hooks/useOverlayClose'

import Icon from '../common/Icon'
import ModalPortal from '../../components/common/ModalPortal'
import UploadNameField from '../common/UploadNameField'
export default function UploadAdvocateDocModal() {
  const {
    uploadDocAdvocate, setUploadDocAdvocate,
    advocateDocName, setAdvocateDocName,
    advocateFileRef, handleUploadAdvocateDoc,
  } = useApp()

  const [pickedFile, setPickedFile] = useState('')
  useEffect(() => { if (!uploadDocAdvocate) setPickedFile('') }, [uploadDocAdvocate])

  const overlayHandlers = useOverlayClose(close)

  if (!uploadDocAdvocate) return null

  function close() {
    setUploadDocAdvocate(false)
    setAdvocateDocName('')
  }

  const canUpload = !!pickedFile && !!advocateDocName.trim()

  return (
    <ModalPortal>
      <div className="overlay" {...overlayHandlers}>
        <div className="modal modal--sm" onClick={e => e.stopPropagation()}>

          <div className="modal__header">
            <h2 className="modal__title">Upload Advocate Document</h2>
            <button type="button" aria-label="Close" title="Close" className="btn-icon" onClick={close}><Icon name="close" /></button>
          </div>

          <p className="fee-hearing-empty u-mb-12">
            Your own document — not linked to any case or client.
          </p>

          <div
            className="upload-dropzone u-mt-16"
            onClick={() => advocateFileRef.current?.click()}
          >
            <div className="upload-dropzone__icon"><Icon name="folder" /></div>
            <p className="upload-dropzone__label">Click to select file</p>
            <p className="upload-dropzone__hint">Any document file (max 50MB)</p>
            <input
              ref={advocateFileRef}
              type="file"
              className="u-hidden"
              onChange={e => {
                const file = e.target.files[0]
                if (!file) return
                setPickedFile(file.name)
                setAdvocateDocName(file.name)
              }}
            />
          </div>

          <UploadNameField fileName={pickedFile} />

          <div className="form-actions">
            <button type="button" className="btn-outline" onClick={close}>Cancel</button>
            <button type="button" className="btn-gold" onClick={handleUploadAdvocateDoc} disabled={!canUpload}>Upload</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
