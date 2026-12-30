// Mounted once for the whole app: any picture upload offers "Take photo" or "Choose file".
// The front camera is mirrored in both the preview and the saved photo.
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
import { isDesktop } from '../../utils/isDesktop'
import '../../styles/components/camera.css'

const takesPictures = input => /image\//.test(input.accept || '')

export default function CameraCaptureHost() {
  const [input, setInput] = useState(null) // the file input that was pressed
  const [live, setLive] = useState(false)
  const [desktop] = useState(isDesktop)
  const [facing, setFacing] = useState(desktop ? 'user' : 'environment')
  const [ready, setReady] = useState(false)
  const [problem, setProblem] = useState('')
  const [shot, setShot] = useState(null) // the photo waiting for "Use photo"
  const videoRef = useRef(null)
  const passRef = useRef(false)

  const close = useCallback(() => { setInput(null); setLive(false); setReady(false); setProblem(''); setShot(null) }, [])

  // Free the preview picture when it is replaced or the window closes
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url) }, [shot])

  useEffect(() => {
    const onClick = e => {
      const el = e.target
      if (!(el instanceof HTMLInputElement) || el.type !== 'file' || el.disabled || !takesPictures(el)) return
      if (passRef.current || !navigator.mediaDevices?.getUserMedia) return
      e.preventDefault()
      setInput(el)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  // Escape closes this window only, not the one under it
  useEffect(() => {
    if (!input) return undefined
    const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close() } }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [input, close])

  useEffect(() => {
    if (!live) return undefined
    let stopped = false
    let stream = null
    setReady(false)
    setProblem('')
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then(async s => {
        if (stopped) { s.getTracks().forEach(t => t.stop()); return }
        stream = s
        videoRef.current.srcObject = s
        await videoRef.current.play()
        if (!stopped) setReady(true)
      })
      .catch(e => {
        if (stopped) return
        setProblem(e?.name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow the camera for this site, or choose a file instead.'
          : 'The camera could not be started. Choose a file instead.')
      })
    return () => { stopped = true; stream?.getTracks().forEach(t => t.stop()) }
  }, [live, facing])

  function chooseFile() {
    passRef.current = true
    input.click()
    passRef.current = false
    close()
  }

  // Freeze the frame so it can be checked before it is used
  function capture() {
    const video = videoRef.current
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (facing === 'user') {
      context.translate(canvas.width, 0)
      context.scale(-1, 1)
    }
    context.drawImage(video, 0, 0)
    canvas.toBlob(blob => {
      if (!blob) { setProblem('The photo could not be saved. Try again.'); return }
      setShot({ blob, url: URL.createObjectURL(blob) })
    }, 'image/jpeg', 0.92)
  }

  // Hand the photo to the upload that asked, as if it had been picked from the device
  function usePhoto() {
    const data = new DataTransfer()
    data.items.add(new File([shot.blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' }))
    input.files = data.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
    close()
  }

  if (!input) return null

  return createPortal(
    <div className={`camera-host${live ? ' camera-host--live' : ''}`} onClick={e => { e.stopPropagation(); if (!live && e.target === e.currentTarget) close() }}>
      {live ? (
        <div className="camera-host__screen" role="dialog" aria-modal="true" aria-label="Camera">
          <div className="camera-host__top">
            <button type="button" className="camera-host__round" onClick={close} aria-label="Close camera"><Icon name="close" /></button>
            <span>{shot ? 'Check the photo' : 'Take photo'}</span>
          </div>

          <div className="camera-host__stage">
            <video ref={videoRef} className={`camera-host__video${facing === 'user' ? ' camera-host__video--mirrored' : ''}`} muted playsInline />
            {shot && <img className="camera-host__shot" src={shot.url} alt="Photo just taken" />}
            {!ready && !problem && <p className="camera-host__note">Starting camera…</p>}
            {problem && (
              <div className="camera-host__note" role="alert">
                <p>{problem}</p>
                <button type="button" className="btn-gold" onClick={chooseFile}>Choose file</button>
              </div>
            )}
          </div>

          {shot ? (
            <div className="camera-host__bar camera-host__bar--review">
              <button type="button" className="camera-host__text" onClick={() => setShot(null)}>Retake</button>
              <button type="button" className="btn-gold" onClick={usePhoto}>Use photo</button>
            </div>
          ) : (
            <div className="camera-host__bar">
              <button type="button" className="camera-host__round" onClick={chooseFile} aria-label="Choose file" title="Choose file"><Icon name="image" /></button>
              <button type="button" className="camera-host__shutter" onClick={capture} disabled={!ready} aria-label="Take photo" />
              {desktop ? <span className="camera-host__spacer" aria-hidden="true" /> : (
                <button type="button" className="camera-host__round" onClick={() => setFacing(f => (f === 'user' ? 'environment' : 'user'))}
                  aria-label="Switch camera" title="Switch camera">
                  <SwitchIcon />
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="camera-host__sheet" role="dialog" aria-modal="true" aria-label="Add a photo">
          <p className="camera-host__title">Add a photo</p>
          <button type="button" className="camera-host__option" onClick={() => setLive(true)}><Icon name="camera" /> Take photo</button>
          <button type="button" className="camera-host__option" onClick={chooseFile}><Icon name="image" /> Choose file</button>
          <button type="button" className="camera-host__cancel" onClick={close}>Cancel</button>
        </div>
      )}
    </div>,
    document.body,
  )
}

export function SwitchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" />
    </svg>
  )
}
