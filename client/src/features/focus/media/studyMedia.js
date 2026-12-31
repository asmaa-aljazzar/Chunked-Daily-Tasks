import api from '../../../api'
import { cleanDeviceId } from './devicePreference'

let sdkPromise

export function loadStudyMedia() {
  // Resolve this optional public bundle at runtime. Vite's dev import analysis
  // still resolves string literals even when they carry @vite-ignore.
  const sdkUrl = new URL(`${import.meta.env.BASE_URL}vendor/study-media/index.js`, window.location.origin).href
  sdkPromise ??= import(/* @vite-ignore */ sdkUrl).catch(() => {
    sdkPromise = null
    throw new Error('Camera tools are not installed on this server yet. Follow the local media setup guide.')
  })
  return sdkPromise
}

export function deviceError(error) {
  return ({ NotAllowedError: 'Permission was denied. Allow this site in your browser settings, then try again.',
    NotFoundError: 'No matching device was found. Connect a camera or microphone and try again.',
    NotReadableError: 'This device is busy in another app. Close that app and try again.',
    OverconstrainedError: 'This device is no longer available. Choose another one.' })[error.name] || error.message || 'The device could not start.'
}

export function mediaConnectionError(error) {
  const message = error?.message || ''
  if (/could not establish pc connection|peer connection.*(?:failed|timeout)|ice connection.*(?:failed|timeout)/i.test(message)) {
    return 'Camera and voice could not connect to the media server. Your focus timer is still running. Retry the media connection.'
  }
  return error?.response?.data?.message || deviceError(error || {})
}
export const deviceChoice = {
  get(kind) { try { return cleanDeviceId(localStorage.getItem(`chunked-device-${kind}`)) } catch { return '' } },
  set(kind, value) { try { localStorage.setItem(`chunked-device-${kind}`, cleanDeviceId(value)) } catch { /* Private browsing. */ } },
}

// Original, lightweight color scenes, generated locally. No photos or remote image requests.
export const backgroundScenes = [
  { id: 'sage', name: 'Sage studio', colors: ['#dbe6dc', '#6d8876', '#eff1df'] },
  { id: 'sand', name: 'Warm sand', colors: ['#f0dfc6', '#bd9074', '#f8f0e3'] },
  { id: 'dusk', name: 'Quiet dusk', colors: ['#353c60', '#82769d', '#d0b5a2'] },
]

export function sceneImage(id) {
  const scene = backgroundScenes.find((item) => item.id === id)
  const canvas = document.createElement('canvas')
  canvas.width = 1280; canvas.height = 720
  const context = canvas.getContext('2d')
  const gradient = context.createLinearGradient(0, 0, 1280, 720)
  gradient.addColorStop(0, scene.colors[0]); gradient.addColorStop(1, scene.colors[1])
  context.fillStyle = gradient; context.fillRect(0, 0, 1280, 720)
  context.fillStyle = scene.colors[2]; context.globalAlpha = 0.18
  context.beginPath(); context.arc(1100, 100, 460, 0, Math.PI * 2); context.fill()
  context.fillRect(100, 100, 220, 420)
  return canvas.toDataURL('image/png')
}

export async function createApprovedCamera({ camera = '', effect = 'none' } = {}) {
  const sdk = await loadStudyMedia()
  const track = await sdk.createLocalVideoTrack({ deviceId: cleanDeviceId(await camera) || undefined, resolution: { width: 640, height: 360, frameRate: 20 } })
  let imageUrl
  try {
    if (effect !== 'none') {
      if (!sdk.supportsBackgroundProcessors()) throw new Error('This browser cannot restore your camera effect. Open Camera settings to choose another background.')
      let options
      if (effect === 'blur') options = { mode: 'background-blur', blurRadius: 12 }
      else if (backgroundScenes.some((item) => item.id === effect)) options = { mode: 'virtual-background', imagePath: sceneImage(effect) }
      else if (effect.startsWith('custom:')) {
        const { data } = await api.get(`/api/camera-backgrounds/${effect.slice(7)}`, { responseType: 'blob' })
        imageUrl = URL.createObjectURL(data)
        options = { mode: 'virtual-background', imagePath: imageUrl }
      } else throw new Error('Choose your camera background again in Camera settings.')
      await track.setProcessor(sdk.BackgroundProcessor(options))
    }
    return track
  } catch (error) { track.stop(); throw error }
  finally { if (imageUrl) URL.revokeObjectURL(imageUrl) }
}
