import Icon from './Icon'

export default function UploadNameField({ fileName }) {
  if (!fileName) return null

  return (
    <div className="upload-filename"><Icon name="file" /> Selected file: <strong>{fileName}</strong></div>
  )
}
