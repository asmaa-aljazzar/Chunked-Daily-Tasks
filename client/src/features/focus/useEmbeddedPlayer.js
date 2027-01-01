import { useCallback, useEffect, useRef, useState } from 'react'
import { ensureYouTubePlaying, ensureYouTubePaused } from './youtubePlaybackCommands'

const providerScripts = new Map()

function loadProvider(type) {
  if (providerScripts.has(type)) return providerScripts.get(type)
  const youtube = type === 'youtube'
  if (youtube && window.YT?.Player) return Promise.resolve(window.YT)
  const readyCallback = youtube ? 'onYouTubeIframeAPIReady' : 'onSpotifyIframeApiReady'
  const result = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const previous = window[readyCallback]
    function cleanup() {
      clearTimeout(timeout)
      if (window[readyCallback] === ready) window[readyCallback] = previous
    }
    function ready(api) {
      cleanup()
      resolve(youtube ? window.YT : api)
      if (typeof previous === 'function') previous(api)
    }
    function failed() {
      cleanup()
      script.remove()
      reject(new Error('Player controls could not load.'))
    }
    const timeout = window.setTimeout(failed, 12000)
    window[readyCallback] = ready
    script.src = youtube ? 'https://www.youtube.com/iframe_api' : 'https://open.spotify.com/embed/iframe-api/v1'
    script.async = true
    script.addEventListener('error', failed, { once: true })
    document.head.append(script)
  }).catch((error) => {
    providerScripts.delete(type)
    throw error
  })
  providerScripts.set(type, result)
  return result
}

const initial = { ready: false, playing: false, muted: false, volume: 100, unavailable: false, title: "", playlist: [], playlistIndex: 0, ended: 0 }

export default function useEmbeddedPlayer(media, hostRef, enabled, scene = false) {
  const [status, setStatus] = useState(initial)
  const controls = useRef(null)
  const play = useCallback(() => controls.current?.play?.(), [])
  const pausePlayback = useCallback(() => controls.current?.pause?.(), [])
  const nextTrack = useCallback(() => controls.current?.next?.(), [])
  const previousTrack = useCallback(() => controls.current?.previous?.(), [])
  const seek = useCallback((seconds) => controls.current?.seek?.(seconds), [])
  const getPosition = useCallback(() => controls.current?.position?.() ?? 0, [])
  const playAt = useCallback((index) => controls.current?.playAt?.(index), [])
  const { type, url, label, expanded, autoplay } = media
  const labelRef = useRef(label)
  useEffect(() => { labelRef.current = label; const iframe = hostRef.current?.querySelector("iframe"); if (iframe) iframe.title = label || "" }, [label, hostRef])

  useEffect(() => {
    if (!enabled || !url || !hostRef.current) return
    const host = hostRef.current
    let active = true
    let destroy
    function unavailable() {
      if (!active) return
      active = false
      clearTimeout(timeout)
      controls.current = null
      destroy?.()
      destroy = undefined
      host.replaceChildren()
      setStatus({ ...initial, unavailable: true })
    }
    setStatus(initial)
    const timeout = window.setTimeout(unavailable, 18000)
    loadProvider(type).then((api) => {
      if (!active) return
      if (type === 'youtube') {
        const src = new URL(url)
        src.searchParams.set('enablejsapi', '1')
        src.searchParams.set('autoplay','0') // Playback is commanded only after player readiness.
        src.searchParams.set('origin', window.location.origin)
        if (scene) {
          src.searchParams.set('playsinline', '1')
          src.searchParams.set('loop', '1')
          const videoId = src.pathname.split('/').at(-1)
          if (/^[\w-]{11}$/.test(videoId)) src.searchParams.set('playlist', videoId)
        }
        const iframe = document.createElement('iframe')
        iframe.src = src.href
        iframe.title = labelRef.current || ""
        iframe.className = 'focus-media__embed focus-media__embed--youtube'
        iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'
        iframe.allowFullscreen = true
        iframe.referrerPolicy = 'strict-origin-when-cross-origin'
        host.replaceChildren(iframe)
        const player = new api.Player(iframe, {
          events: {
            onReady: () => {
              if (!active) return
              clearTimeout(timeout)
              controls.current = {
                toggle: () => player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(),
                play: () => ensureYouTubePlaying(player),
                pause: () => ensureYouTubePaused(player),
                mute: (muted) => muted ? player.mute() : player.unMute(),
                volume: (volume) => player.setVolume(volume),
                next: () => player.nextVideo(), previous: () => player.previousVideo(), playAt: (index) => player.playVideoAt(index),
                seek: (seconds) => player.seekTo(seconds, true), position: () => player.getCurrentTime(),
              }
              setStatus({ ...initial, ready: true, volume: player.getVolume(), muted: player.isMuted(), title: player.getVideoData?.()?.title || "", playlist: player.getPlaylist() || [], playlistIndex: Math.max(0, player.getPlaylistIndex?.() ?? 0) })
              if (autoplay) player.playVideo()
            },
            onStateChange: ({ data }) => {
              if (active && data !== 3) setStatus((previous) => ({ ...previous, playing: data === 1, ended: previous.ended + Number(data === 0), title: player.getVideoData?.()?.title || previous.title, playlist: player.getPlaylist() || [], playlistIndex: Math.max(0, player.getPlaylistIndex?.() ?? 0) }))
            },
            onError: unavailable,
            onAutoplayBlocked: () => {
              if (!active || !scene || player.isMuted()) return
              player.mute()
              setStatus((previous) => ({ ...previous, muted: true }))
              player.playVideo()
            },
          },
        })
        destroy = () => player.destroy()
        return
      }

      const [, entityType, id] = new URL(url).pathname.split('/').filter(Boolean)
      const target = document.createElement('div')
      host.replaceChildren(target)
      api.createController(target, { uri: `spotify:${entityType}:${id}`, width: '100%', height: expanded ? 352 : 152 }, (player) => {
        if (!active) {
          player.destroy()
          return
        }
        clearTimeout(timeout)
        destroy = () => player.destroy()
        controls.current = { toggle: () => player.togglePlay() }
        setStatus({ ...initial, ready: true })
        player.addListener('playback_update', ({ data }) => {
          if (active) setStatus((previous) => ({ ...previous, playing: !data.isPaused }))
        })
      })
    }).catch(unavailable)
    return () => {
      active = false
      clearTimeout(timeout)
      controls.current = null
      destroy?.()
      host.replaceChildren()
    }
  }, [enabled, expanded, hostRef, scene, type, url, autoplay])

  return {
    ...status,
    togglePlayback: () => controls.current?.toggle(),
    play,
    pausePlayback,
    nextTrack, previousTrack, seek, getPosition, playAt,
    toggleMute() {
      const muted = !status.muted
      controls.current?.mute?.(muted)
      setStatus((previous) => ({ ...previous, muted }))
    },
    changeVolume(volume) {
      controls.current?.volume?.(volume)
      setStatus((previous) => ({ ...previous, volume }))
    },
  }
}
