import UpgradeButton from '../../billing/UpgradeButton'
import { useI18n } from '../../locale/useI18n'
import { useContext, useEffect, useRef, useState } from 'react'
import SurfaceVisibilityContext from '../../../components/ui/SurfaceVisibilityContext'
import api from '../../../api'
import Modal from '../../../components/ui/Modal'
import Select from '../../../components/ui/Select'
import Icon from '../../../components/ui/Icon'
import { toast } from 'sonner'
import { cameraDeviceId } from './devicePreference'
import { displayedCamera, releasePreview, takePreview } from './cameraPreviewOwnership'
import { backgroundScenes, createApprovedCamera, deviceChoice, deviceError, loadStudyMedia, sceneImage } from './studyMedia'

const field = 'w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm'

export default function CameraPreview(props) {


  const surfaceVisible = useContext(SurfaceVisibilityContext)
  return surfaceVisible ? <CameraPreviewContent {...props} /> : null
}

function CameraPreviewContent({ policy, onConfirm, onClose, joining = false, preferences, liveRoom = false, liveCamera = null, liveMicrophoneOn = false, liveMicrophoneDisabled = false, onToggleLiveMicrophone, onStopLiveCamera }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const [camera, setCamera] = useState(() => preferences?.camera || deviceChoice.get('camera'))
  const [microphone, setMicrophone] = useState(() => deviceChoice.get('microphone'))
  const [devices, setDevices] = useState([])
  const [previewTrack, setTrack] = useState(null)
  // The published track is borrowed for display only. The modal owns only
  // a new, private preview; closing settings must never stop a live camera.
  const { track, borrowed } = displayedCamera(previewTrack, liveCamera)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [effect, setEffect] = useState(preferences?.effect || 'none')
  const [effectsSupported, setEffectsSupported] = useState(null)
  const [customAllowed, setCustomAllowed] = useState(false)
  const [imageUploadsReady, setImageUploadsReady] = useState(false)
  const [custom, setCustom] = useState([])
  const [uploadedName, setUploadedName] = useState('')
  const [testLevel, setTestLevel] = useState(null)
  const micOn = liveRoom ? liveMicrophoneOn : testLevel !== null
  const video = useRef(null)
  const uploadInput = useRef(null)
  const owned = useRef(null)
  const processor = useRef(null)
  const alive = useRef(true)
  const test = useRef(null)
  const images = useRef(new Map())

  useEffect(() => {
    alive.current = true
    const loadedImages = images.current
    const request = new AbortController()
    api.get('/api/focus-rooms/capabilities', { signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setCustomAllowed(Boolean(data.entitlements.camera.custom_backgrounds))
      if (!request.signal.aborted) setImageUploadsReady(Boolean(data.image_uploads_enabled))
    }).catch(() => {})
    api.get('/api/camera-backgrounds', { signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) setCustom(data.backgrounds || [])
    }).catch(() => {})
    return () => {
      alive.current = false; request.abort(); releasePreview(owned)
      test.current?.stop(); loadedImages.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  useEffect(() => {
    if (!track || !video.current) return
    const element = video.current
    track.attach(element)
    return () => { track.detach(element) }
  }, [track])

  useEffect(() => {
    if (!liveCamera && !liveMicrophoneOn) return
    let active = true
    navigator.mediaDevices?.enumerateDevices().then((list) => { if (active) setDevices(list) }).catch(() => {})
    if (liveCamera) loadStudyMedia().then((sdk) => { if (active) setEffectsSupported(sdk.supportsBackgroundProcessors()) }).catch(() => {})
    return () => { active = false }
  }, [liveCamera, liveMicrophoneOn])

  async function refreshDevices() {
    const list = await navigator.mediaDevices.enumerateDevices()
    if (alive.current) setDevices(list)
  }

  async function togglePreviewCamera() {
    if (!track) return startCamera()
    if (policy === 'required') { toast.info('This room requires your camera.', { action: { label: 'Leave room', onClick: onClose } }); return }
    releasePreview(owned); processor.current = null; setTrack(null)
    if (liveCamera) {
      setBusy(true); setError("")
      try { await onStopLiveCamera?.() } catch (failure) { if (alive.current) setError(deviceError(failure)) }
      finally { if (alive.current) setBusy(false) }
    }
  }

  async function prepareCamera(selectedCamera, selectedEffect) {
    releasePreview(owned); processor.current = null; setTrack(null)
    // A requested device/effect change is previewed privately before publication.
    // Stop the old live camera first, rather than opening two captures on Safari
    // or exposing an unprocessed background to the room.
    if (liveCamera) await onStopLiveCamera?.()
    if (!alive.current) return
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Devices need HTTPS or localhost and a supported browser.')
    const sdk = await loadStudyMedia()
    if (!alive.current) return
    const next = await createApprovedCamera({ camera: selectedCamera, effect: selectedEffect })
    if (!alive.current) { next.stop(); return }
    owned.current = next; setTrack(next)
    processor.current = next.getProcessor()
    setEffect(selectedEffect)
    setEffectsSupported(sdk.supportsBackgroundProcessors())
    deviceChoice.set('camera', await cameraDeviceId(next, selectedCamera))
    await refreshDevices()
  }

  async function startCamera() {
    if (busy) return
    setBusy(true); setError('')
    try { await prepareCamera(camera, effect) }
    catch (failure) { if (alive.current) setError(deviceError(failure)) }
    finally { if (alive.current) setBusy(false) }
  }

  async function selectCamera(value) {
    if (busy) return
    setCamera(value)
    if (!track) return
    setBusy(true); setError('')
    try { await prepareCamera(value, effect) }
    catch (failure) { if (alive.current) setError(deviceError(failure)) }
    finally { if (alive.current) setBusy(false) }
  }

  async function selectMicrophone(value) {
    setMicrophone(value)
    deviceChoice.set('microphone', value)
    // Changing a live input requires a new explicit unmute; just opening
    // settings does not change the live mic or request a second capture.
    if (liveRoom && liveMicrophoneOn) await onToggleLiveMicrophone?.()
  }

  async function changeEffect(value) {
    if (!track || busy) return
    setBusy(true); setError('')
    try { await applyEffect(value) }
    finally { if (alive.current) setBusy(false) }
  }

  async function applyEffect(value) {
    try {
      if (borrowed) { await prepareCamera(camera, value); return }
      const sdk = await loadStudyMedia()
      let options = { mode: 'disabled' }
      if (value === 'blur') options = { mode: 'background-blur', blurRadius: 12 }
      else if (backgroundScenes.some((scene) => scene.id === value)) options = { mode: 'virtual-background', imagePath: sceneImage(value) }
      else if (value.startsWith('custom:')) {
        const id = value.slice(7)
        if (!images.current.has(id)) {
          const { data } = await api.get(`/api/camera-backgrounds/${id}`, { responseType: 'blob' })
          if (!alive.current) return
          images.current.set(id, URL.createObjectURL(data))
        }
        options = { mode: 'virtual-background', imagePath: images.current.get(id) }
      }
      if (!alive.current || owned.current !== track) return
      if (!processor.current) {
        const next = sdk.BackgroundProcessor(options)
        await track.setProcessor(next)
        if (!alive.current || owned.current !== track) { track.stop(); await next.destroy(); return }
        processor.current = next
      } else await processor.current.switchTo(options)
      if (alive.current) setEffect(value)
    } catch {
      // A failed privacy effect must never leave a raw camera available for publication.
      releasePreview(owned); processor.current = null; setTrack(null); setEffect('none')
      if (alive.current) setError('That effect could not start. The camera was stopped. Restart it to try another effect or continue without one.')
    }
  }

  async function upload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !track || busy || joining || !imageUploadsReady || !customAllowed || !effectsSupported) return
    setBusy(true); setError('')
    try {
      const form = new FormData(); form.append('image', file)
      const { data } = await api.post('/api/camera-backgrounds', form)
      if (alive.current) {
        setCustom((items) => [...items, { id: data.id }])
        setUploadedName(file.name)
        await applyEffect(`custom:${data.id}`)
      }
    } catch (failure) { if (alive.current) setError(failure.response?.data?.message || 'Could not save this background. Use JPG, PNG, or WebP under 5 MB and 2048 × 2048 pixels.') }
    finally { if (alive.current) setBusy(false) }
  }

  async function removeCustom() {
    if (!effect.startsWith('custom:') || busy) return
    setBusy(true); setError('')
    const id = effect.slice(7)
    try {
      if (liveCamera) await onStopLiveCamera?.()
      releasePreview(owned); processor.current = null; setTrack(null); setEffect('none')
      await api.delete(`/api/camera-backgrounds/${id}`)
      if (alive.current) {
        setCustom((items) => items.filter((item) => item.id !== id))
        setUploadedName('')
      }
    } catch { if (alive.current) setError('Could not delete this background. Try again.') }
    finally { if (alive.current) setBusy(false) }
  }

  async function testMicrophone() {
    if (liveRoom) { await onToggleLiveMicrophone?.(); return }
    if (test.current) { test.current.stop(); test.current = null; setTestLevel(null); return }
    setBusy(true); setError('')
    let stream, context, interval
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: microphone ? { exact: microphone } : undefined }, video: false })
      if (!alive.current) { stream.getTracks().forEach((item) => item.stop()); return }
      const resource = { stop: () => { clearInterval(interval); stream.getTracks().forEach((item) => item.stop()); context?.close().catch(() => {}) } }
      test.current = resource
      context = new AudioContext()
      await context.resume()
      if (!alive.current || test.current !== resource) { resource.stop(); return }
      const analyser = context.createAnalyser(); analyser.fftSize = 256
      context.createMediaStreamSource(stream).connect(analyser)
      const buffer = new Uint8Array(analyser.fftSize)
      interval = window.setInterval(() => {
        analyser.getByteTimeDomainData(buffer)
        setTestLevel(Math.min(1, Math.sqrt(buffer.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / buffer.length) * 4))
      }, 100)
      setTestLevel(0)
      deviceChoice.set('microphone', microphone)
      await refreshDevices()
    } catch (failure) { clearInterval(interval); stream?.getTracks().forEach((item) => item.stop()); context?.close().catch(() => {}); test.current = null; if (alive.current) setError(deviceError(failure)) }
    finally { if (alive.current) setBusy(false) }
  }

  async function confirm(withCamera) {
    if (busy || joining || (withCamera && !track)) return
    setBusy(true)
    const selectedCamera = await cameraDeviceId(withCamera ? (owned.current || liveCamera) : null, camera)
    if (!alive.current) return
    test.current?.stop(); test.current = null
    deviceChoice.set('microphone', microphone)
    const approved = takePreview(owned, withCamera) // never transfer or republish a borrowed live track
    // The caller now owns the preview track and its processor, including its cleanup.
    onConfirm({ track: approved, microphone, preferences: { camera: selectedCamera, effect } })
    if (alive.current) setBusy(false)
  }

  return <Modal title={joining ? uiT("Joining room") : liveRoom ? uiT("Camera & background") : uiT("Camera preview")} titleClassName="m-0 text-lg font-semibold" mascot={null} className="max-w-2xl study-preview-dialog" contentClassName="study-preview-dialog__content" onClose={() => { if (!joining) onClose() }}
    titleAside={<div className="flex shrink-0 items-center gap-2">
      <button type="button" className="focus-room__primary" disabled={busy || joining || (policy === 'required' && !track)} onClick={() => confirm(Boolean(track))}>{t("Continue")}</button>
      <button type="button" className="focus-room__secondary focus-room__icon" aria-label={uiT("Close camera preview")} disabled={joining} onClick={onClose}><Icon name="close" size={18} /></button>
    </div>}>
    <div className="study-preview" aria-label={uiT("Local camera preview")}>
      {track ? <video ref={video} autoPlay muted playsInline className="h-full w-full object-cover" /> : <p>{uiT("Camera is off")}</p>}
      <div className="study-preview__devices" role="group" aria-label={uiT("Preview devices")}>
        <button type="button" className="study-preview__device" aria-label={liveRoom ? uiT(micOn ? "Mute microphone" : "Unmute microphone") : uiT(micOn ? "Turn preview microphone off" : "Turn preview microphone on")} title={liveRoom ? uiT(micOn ? "Mute microphone" : "Unmute microphone") : uiT("Test microphone locally, without broadcasting")} aria-pressed={micOn} disabled={busy || joining || (liveRoom && liveMicrophoneDisabled)} onClick={testMicrophone}><Icon name={micOn ? 'microphone' : 'microphone-off'} size={18} /></button>
        <button type="button" className="study-preview__device" aria-label={track ? uiT("Turn preview camera off") : uiT("Turn preview camera on")} title={track ? uiT("Turn preview camera off") : uiT("Turn preview camera on")} aria-pressed={Boolean(track)} disabled={busy || joining || policy === 'disabled'} onClick={togglePreviewCamera}><Icon name={track ? 'camera' : 'camera-off'} size={18} /></button>
      </div>
      {track && <span className="study-preview__label">{uiT(borrowed ? "Camera is live in the room" : "Only you can see this")}</span>}
    </div>
    <div className="study-preview-dialog__settings grid grid-cols-2 gap-3">
      <div className="grid min-w-0 content-start gap-3">
      <label className="grid gap-1 text-xs">{t("Camera")}<Select className={field} disabled={busy || joining} value={camera} onChange={(event) => selectCamera(event.target.value)}><option value="">{t("System default")}</option>{devices.filter((item) => item.kind === 'videoinput').map((item, index) => <option key={item.deviceId || index} value={item.deviceId}>{item.label || uiT("Camera {value1}", {value1: index + 1})}</option>)}</Select></label>
      <label className="grid gap-1 text-xs">{t("Microphone")}<Select className={field} disabled={busy || joining || testLevel !== null} value={microphone} onChange={(event) => selectMicrophone(event.target.value)}><option value="">{t("System default")}</option>{devices.filter((item) => item.kind === 'audioinput').map((item, index) => <option key={item.deviceId || index} value={item.deviceId}>{item.label || uiT("Microphone {value1}", {value1: index + 1})}</option>)}</Select></label>
        <div className="h-9 overflow-hidden">
          {!liveRoom && testLevel !== null && <label className="grid gap-1 text-xs">{uiT("Microphone level (no playback)")}<meter min="0" max="1" value={testLevel} className="w-full" /></label>}
        </div>
      </div>
      <div className="min-w-0">
    <label className="grid gap-1 text-xs">{t("Background")}<Select value={effect} disabled={!track || busy || joining || !effectsSupported} className={field} onChange={(event) => changeEffect(event.target.value)}>
      <option value="none">{uiT("Original background")}</option><option value="blur">{uiT("Blur (free)")}</option>{backgroundScenes.map((item) => <option key={item.id} value={item.id}>{item.name}{" " + uiT("(free)")}</option>)}{customAllowed && custom.map((item, index) => <option key={item.id} value={`custom:${item.id}`}>{uiT("My background") + " "}{index + 1}</option>)}
    </Select></label>
    <div className="mt-3 min-h-20">
    {customAllowed ? <div>
      <input ref={uploadInput} type="file" accept="image/png,image/jpeg,image/webp" disabled={!track || busy || joining || !imageUploadsReady || !effectsSupported} onChange={upload} hidden />
      <button type="button" disabled={!track || busy || joining || !imageUploadsReady || !effectsSupported} onClick={() => uploadInput.current?.click()}
        className="flex w-full items-center gap-3 rounded-xl border border-dashed border-[var(--theme-control-border)] bg-[var(--theme-tint)] px-3 py-3 text-start text-sm text-[var(--theme-text)] transition-colors hover:bg-[var(--theme-tint-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50">
        <Icon name="image" size={21} className="shrink-0 text-[var(--primary)]" /><span className="min-w-0 flex-1 font-medium">{uiT("Upload background")}</span><Icon name="plus" size={16} className="shrink-0" />
      </button>
      <div className="mt-2 flex h-6 min-w-0 items-center gap-2">
        <div role="status" className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted">{uploadedName && <><Icon name="check" size={14} className="shrink-0 text-[var(--primary)]" /><span className="truncate" title={uploadedName}>{uiT("Uploaded:") + " "}{uploadedName}</span></>}</div>
        {effect.startsWith('custom:') && <button type="button" className="shrink-0 text-xs underline" disabled={busy || joining} onClick={removeCustom}>{uiT("Delete background")}</button>}
      </div>
    </div> : <UpgradeButton feature="Custom camera backgrounds" featureUnavailable />}
    </div>
      </div>
    </div>
    <div className="study-preview-dialog__feedback text-xs">
      {borrowed && <p className="m-0 text-muted">{uiT("Changing the camera or background pauses your broadcast until you confirm the new preview.")}</p>}
      {error && <p role="alert" title={error} className="m-0 text-[var(--theme-danger)]">{error}</p>}
      <div role="status">
        {!error && (busy ? <p className="m-0">{uiT("Preparing devices.")}</p>
          : effectsSupported === false ? <p className="m-0 text-muted">{uiT("Background effects are unavailable in this browser.")}</p>
          : customAllowed && !imageUploadsReady ? <p className="m-0 text-muted">{uiT("Custom image uploads are temporarily unavailable.")}</p> : null)}
      </div>
    </div>
  </Modal>
}
