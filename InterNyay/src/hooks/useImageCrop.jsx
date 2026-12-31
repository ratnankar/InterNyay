import { useCallback, useRef, useState } from 'react'
import ImageCropModal from '../components/common/ImageCropModal'
import { assertImageFile } from '../utils/imageUtils'
import { getErrorMessage } from '../utils/errorMessages'

export default function useImageCrop({ shape = 'circle', title = 'Adjust photo', onError } = {}) {
  const [file, setFile] = useState(null)
  const onDoneRef = useRef(null)

  const pick = useCallback((chosen, onDone) => {
    if (!chosen) return

    try {
      assertImageFile(chosen)
    } catch (e) {
      onError?.(getErrorMessage(e, 'Please choose a different image.'))
      return
    }

    onDoneRef.current = onDone
    setFile(chosen)
  }, [onError])

  const cropper = file ? (
    <ImageCropModal
      file={file}
      shape={shape}
      title={title}
      onCancel={() => setFile(null)}
      onDone={dataUrl => {
        setFile(null)
        onDoneRef.current?.(dataUrl)
      }}
    />
  ) : null

  return { pick, cropper }
}
