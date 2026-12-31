import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import useOverlayClose from '../../hooks/useOverlayClose'
import { registerConfirmHost } from '../../utils/confirmDialog'
import ModalPortal from './ModalPortal'

export default function ConfirmHost() {
  const [current, setCurrent] = useState(null)
  const currentRef = useRef(null)
  const queueRef = useRef([])
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)
  const confirmRef = useRef(null)
  const returnFocusRef = useRef(null)

  const show = useCallback(item => {
    currentRef.current = item
    returnFocusRef.current = document.activeElement
    setCurrent(item)
  }, [])

  useEffect(() => registerConfirmHost(opts => new Promise(resolve => {
    const item = { opts, resolve }
    if (currentRef.current) queueRef.current.push(item)
    else show(item)
  })), [show])

  const settle = useCallback(value => {
    const item = currentRef.current
    if (!item) return
    item.resolve(value)
    const next = queueRef.current.shift() || null
    currentRef.current = next
    setCurrent(next)
    if (!next) {
      const back = returnFocusRef.current
      returnFocusRef.current = null
      if (back && typeof back.focus === 'function' && document.contains(back)) back.focus()
    }
  }, [])

  useEffect(() => {
    if (!current) return undefined
    ;(current.opts.danger ? cancelRef : confirmRef).current?.focus()

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        settle(false)
        return
      }
      if (e.key !== 'Tab') return
      const items = [...(dialogRef.current?.querySelectorAll('button:not(:disabled)') || [])]
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      else if (!dialogRef.current.contains(document.activeElement)) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [current, settle])

  const overlay = useOverlayClose(() => settle(false))

  if (!current) return null
  const { title, message, confirmLabel, cancelLabel, danger } = current.opts

  return (
    <ModalPortal>
      <div className="overlay overlay--stacked confirm-overlay" {...overlay}>
        <div
          ref={dialogRef}
          className="modal modal--sm confirm-dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-message"
        >
          <div className="confirm-dialog__head">
            <span className={`confirm-dialog__icon${danger ? ' confirm-dialog__icon--danger' : ''}`} aria-hidden="true">
              <Icon name={danger ? 'trash' : 'warning'} />
            </span>
            <h2 className="modal__title confirm-dialog__title" id="confirm-title">{title}</h2>
          </div>
          <p className="confirm-dialog__message" id="confirm-message">{message}</p>
          <div className="form-actions confirm-dialog__actions">
            <button type="button" ref={cancelRef} className="btn-outline" onClick={() => settle(false)}>{cancelLabel}</button>
            <button type="button" ref={confirmRef} className={danger ? 'btn-danger' : 'btn-gold'} onClick={() => settle(true)}>{confirmLabel}</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
