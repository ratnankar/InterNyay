import { useCallback, useRef } from 'react'

export default function useFieldToggle(open, setOpen, disabled = false) {
  const wasOpen = useRef(false)
  const pressed = useRef(false)

  const onPointerDown = useCallback(() => {
    wasOpen.current = open
    pressed.current = true
  }, [open])

  const onFocus = useCallback(() => {
    if (!disabled && !pressed.current) setOpen(true)
  }, [disabled, setOpen])

  const onClick = useCallback(() => {
    pressed.current = false
    if (disabled) return
    setOpen(!wasOpen.current)
  }, [disabled, setOpen])

  const onBlur = useCallback(() => { pressed.current = false }, [])

  return { onPointerDown, onFocus, onClick, onBlur }
}
