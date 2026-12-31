import { useCallback, useRef } from 'react'

export default function useOverlayClose(onClose, { backdrop = true } = {}) {
  const pressedOnOverlay = useRef(false)

  const onMouseDown = useCallback((e) => {
    pressedOnOverlay.current = e.target === e.currentTarget
  }, [])

  const onClick = useCallback((e) => {
    const shouldClose = pressedOnOverlay.current && e.target === e.currentTarget
    pressedOnOverlay.current = false
    if (shouldClose) onClose(e)
  }, [onClose])

  if (!backdrop) return {}

  return { onMouseDown, onClick }
}
