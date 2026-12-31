import { savedMediaSelection } from './musicPlayback.js'

const supportedImages = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']
const supportedVideos = ['video/mp4', 'video/webm', 'video/ogg']
const supportedAudio = ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/aac', 'audio/flac', 'audio/x-m4a']

export const fileAccept = {
  background: [...supportedImages, ...supportedVideos].join(','),
  sound: 'audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac,.flac',
}

export function deviceMedia(file, category) {
  const type = category === 'sound' && (supportedAudio.includes(file.type) || (!file.type && /\.(mp3|wav|m4a|ogg|webm|aac|flac)$/i.test(file.name))) ? 'audio'
    : category === 'background' && supportedImages.includes(file.type) ? 'image'
    : category === 'background' && supportedVideos.includes(file.type) ? 'video' : null
  if (!type) throw new Error(category === 'sound' ? 'Choose a supported audio file, such as MP3 or WAV.' : 'Choose a JPG, PNG, WebP, MP4, or WebM file.')
  const limit = type === 'video' ? 100 : type === 'audio' ? 30 : 15
  if (!file.size || file.size > limit * 1024 * 1024) throw new Error(`Choose a file up to ${limit} MB.`)
  return { source: 'device', type, file, label: file.name }
}

export function linkedMedia(value, category, format) {
  let url
  try { url = new URL(value.trim()) } catch { throw new Error('Enter a complete HTTPS link.') }
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Enter a public HTTPS link.')
  const parts = url.pathname.split('/').filter(Boolean)
  const host = url.hostname.toLowerCase()
  const youtube = host === 'youtu.be' || ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'www.youtube-nocookie.com'].includes(host)
  if (youtube) {
    const id = host === 'youtu.be' ? parts[0] : url.searchParams.get('v') ??
      (['embed', 'shorts', 'live'].includes(parts[0]) ? parts[1] : '')
    const list = url.searchParams.get('list')
    if (/^[\w-]+$/.test(list ?? '') && list) {
      return { source: 'link', type: 'youtube', url: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`, label: 'YouTube playlist' }
    }
    if (/^[\w-]{11}$/.test(id ?? '')) {
      return { source: 'link', type: 'youtube', url: `https://www.youtube-nocookie.com/embed/${id}`, label: 'YouTube video' }
    }
    throw new Error('Enter a YouTube video link.')
  }
  if (category === 'sound') {
    if (host === 'open.spotify.com') {
      const [type, id] = parts.filter((part) => part !== 'embed' && !part.startsWith('intl-'))
      if (['track', 'playlist', 'album', 'episode', 'show', 'artist'].includes(type) && /^[a-zA-Z0-9]{22}$/.test(id ?? '')) {
        return { source: 'link', type: 'spotify', url: `https://open.spotify.com/embed/${type}/${id}`, label: 'Spotify', expanded: ['album', 'playlist', 'artist'].includes(type) }
      }
    }
    throw new Error('Use a YouTube or Spotify link for sound.')
  }
  if (host === 'open.spotify.com') throw new Error('Spotify links go in Sounds.')
  const video = /\.(mp4|webm|ogv|ogg)$/i.test(url.pathname) || format === 'video'
  return { source: 'link', type: video ? 'video' : 'image', url: url.href, label: video ? 'Linked video' : 'Linked photo' }
}

export function validateLinkedMedia(media) {
  if (!['image', 'video'].includes(media.type)) return Promise.resolve(media)
  return new Promise((resolve, reject) => {
    const element = media.type === 'image' ? new Image() : document.createElement('video')
    const cleanup = () => { clearTimeout(timer); element.onload = element.onloadedmetadata = element.onerror = null; if (media.type === 'video') { element.removeAttribute('src'); element.load() } }
    const loaded = () => { cleanup(); resolve(media) }
    const failed = () => { cleanup(); reject(new Error(`That ${media.type === 'image' ? 'photo' : 'video'} could not load. Use a direct public HTTPS file link.`)) }
    const timer = setTimeout(failed, 10000)
    element.onload = loaded; element.onloadedmetadata = loaded; element.onerror = failed
    if (media.type === 'video') element.preload = 'metadata'
    element.src = media.url
  })
}

function openMediaDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('chunked-focus-media', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('preferences')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function withMediaStore(mode, operation) {
  const database = await openMediaDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('preferences', mode)
      const request = operation(transaction.objectStore('preferences'))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request.error)
    })
  } finally {
    database.close()
  }
}

export function readMedia(userId) {
  return withMediaStore('readonly', (store) => store.get(String(userId))).then(savedMediaSelection)
}

export function saveMedia(userId, selection) {
  return withMediaStore('readwrite', (store) => store.put(savedMediaSelection(selection), String(userId)))
}
