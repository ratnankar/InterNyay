import { useCallback, useEffect, useState } from 'react'

export default function usePdfViewer() {
  const [viewer, setViewer] = useState(null)

  useEffect(() => {
    return () => {
      if (viewer) URL.revokeObjectURL(viewer.url)
    }
  }, [viewer])

  const open = useCallback(async (loadUrl, title) => {
    const url = await loadUrl()
    setViewer({ url, title })
  }, [])

  const close = useCallback(() => setViewer(null), [])

  return { viewer, open, close }
}
