import { matchingMusicRequest, musicSourceKey, focusBackgroundForViewport, focusBackgroundChange } from './musicPlayback'
import { useUpgrade } from '../billing/UpgradeContext'
import { useI18n } from '../locale/useI18n'
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { toggleBackgroundSound } from './backgroundSound'
import useFocusSoundCatalog from './useFocusSoundCatalog'
import SurfaceVisibilityContext from '../../components/ui/SurfaceVisibilityContext'
import MediaPicker from './MediaPicker'
import MusicPlayer from './MusicPlayer'
import useMediaUrl from './useMediaUrl'
import FocusWatch from './FocusWatch'
import WatchQueueEditor from './WatchQueueEditor'
import { toast } from 'sonner'
import Icon from '../../components/ui/Icon'
import api from '../../api'
import useEmbeddedPlayer from './useEmbeddedPlayer'
import { readMedia, saveMedia } from './focusMediaSources'
import { backgroundPresets } from './focusMediaPresets'

const builtIn = {
  background: backgroundPresets,
  sound: [
    { source: 'site', type: 'silent', label: 'Quiet' },
  ],
}
const defaults = { background: builtIn.background[1], sound: builtIn.sound[0] }

function VideoBackdrop({ url, ambience }) {
  const {t:uiT} = useI18n()


  const player = useRef(null)
  const soundtrack = useRef(null)
  const [failed, setFailed] = useState(false)
  const [muted, setMuted] = useState(true)
  const [pending, setPending] = useState(false)
  const [controlHost, setControlHost] = useState(null)
  const busy = useRef(false)
  const label = muted ? 'Unmute background' : 'Mute background'

  // Camera/watch backgrounds live in a negative stacking context. Put their
  // interactive control on the room itself, never inside that background.
  useLayoutEffect(() => {
    setControlHost(player.current?.closest('.focus-room--camera') ?? null)
  }, [url])

  async function toggleSound() {
    if (busy.current) return
    busy.current = true
    setPending(true)
    try {
      setMuted(await toggleBackgroundSound({ video: player.current, audio: soundtrack.current, ambience, muted }))
    } catch {
      toast.error('Could not play the background sound. Try again.')
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  const soundControl = failed ? <span className="focus-media__video-control" role="status">{uiT("Background video unavailable")}</span>
    : <button type="button" className="focus-media__video-control focus-room__secondary focus-room__icon"
      aria-label={label} aria-pressed={!muted} aria-busy={pending} disabled={pending} title={label} onClick={toggleSound}><Icon name={muted ? 'soundOff' : 'sound'} size={18} /></button>

  return <>
    <div className="focus-media__backdrop" aria-hidden="true">
      <video ref={player} src={url} muted={Boolean(ambience) || muted} playsInline loop autoPlay disablePictureInPicture
        onError={() => { setFailed(true); soundtrack.current?.pause() }} />
    </div>
    {ambience && <audio ref={soundtrack} src={api.getUri({ url: `/api/focus-sounds/${ambience}` })}
      loop preload="none" hidden />}
    {controlHost ? createPortal(soundControl, controlHost) : soundControl}
  </>
}

function YouTubeScene({ media, canvasColor, onCanvasColor }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const host = useRef(null)
  const player = useEmbeddedPlayer(media, host, true, true)
  const { ready, play, pausePlayback } = player

  useEffect(() => {
    const iframe = host.current?.querySelector('iframe')
    if (!ready || !iframe || typeof IntersectionObserver !== 'function') return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio > 0.5) play()
      else pausePlayback()
    }, { threshold: [0, 0.51] })
    observer.observe(iframe)
    return () => observer.disconnect()
  }, [pausePlayback, play, ready])

  const label = player.muted ? 'Unmute background' : 'Mute background'
  return <section className="focus-media__youtube-scene" aria-label={uiT("YouTube scene")}>
    <div className="focus-media__scene-tools">
      <label className="inline-flex items-center gap-2 text-xs font-semibold">
        <input type="color" aria-label={t("Page color")} value={canvasColor || '#f6f5ee'}
          onChange={(event) => onCanvasColor(event.target.value)} />{t("Page color")}</label>
      {canvasColor && <button type="button" className="focus-room__secondary" onClick={() => onCanvasColor(null)}>{uiT("Use theme color")}</button>}
      {!player.unavailable && <button type="button" className="focus-room__secondary focus-room__icon ms-auto"
        aria-label={label} title={label} disabled={!ready} onClick={() => {
          player.toggleMute()
          if (!player.playing) play()
        }}><Icon name={player.muted ? 'soundOff' : 'sound'} size={18} /></button>}
    </div>
    <div className="focus-media__youtube-frame"><div ref={host} className="focus-media__youtube-host" /></div>
    {player.unavailable && <p role="status">{uiT("Couldn’t load this YouTube scene.")}</p>}
  </section>
}

export function FocusBackground({ media, canvasColor, onCanvasColor, shared = false }) {
  const {t:uiT} = useI18n()


  const url = useMediaUrl(media)
  const [failed, setFailed] = useState(false)
  if (!url) return null
  if (shared && media.type === 'youtube') return <div className="focus-media__backdrop"><iframe title={uiT("Room video background")} src={`${url}?autoplay=1&mute=1&controls=0&playsinline=1`} allow="autoplay" referrerPolicy="strict-origin-when-cross-origin" /></div>
  if (shared && media.type === 'video') return <div className="focus-media__backdrop"><video src={url} playsInline loop autoPlay muted disablePictureInPicture /></div>
  if (media.type === 'youtube') return <YouTubeScene key={url} media={media} canvasColor={canvasColor} onCanvasColor={onCanvasColor} />
  if (media.type === 'video') return <VideoBackdrop key={url} url={url} ambience={media.ambience} />
  if (failed) return null
  return <div className="focus-media__backdrop">
    <img className="focus-media__photo" src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    {media.animated && <span className="focus-media__rain" aria-hidden="true" />}
  </div>
}

export default function FocusMedia({ userId, premium, children }) {
  const {t:uiT} = useI18n()

  const upgrade = useUpgrade()

  const surfaceVisible = useContext(SurfaceVisibilityContext)
  const [selection, setSelection] = useState(defaults)
  const selectionRef = useRef(defaults)
  const [mobileViewport, setMobileViewport] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)')
    const update = () => setMobileViewport(query.matches)
    update(); query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  // Only an explicit click opens the media picker; text drafts remain separate.
  const [open, setOpen] = useState(null)
  const [playRequest,setPlayRequest] = useState(null)
  const playSequence=useRef(0)
  useEffect(()=>{if(!surfaceVisible){setOpen(null);setPlayRequest(null)}},[surfaceVisible])
  const [catalog, refreshCatalog, checkCatalogFreshness] = useFocusSoundCatalog(userId,premium)
  useEffect(() => { if (open) checkCatalogFreshness() }, [open,checkCatalogFreshness])
  const [storageError, setStorageError] = useState(false)
  const [playingLayers, setPlayingLayers] = useState([])
  const [layerError, setLayerError] = useState('')
  const [layersPlaying, setLayersPlaying] = useState(false)
  const [soundAnchor, setSoundAnchor] = useState(null)
  const [soundPosition, setSoundPosition] = useState(null)
  const soundPlayerRef = useRef(null)
  const soundHomeRef = useRef(null)
  const [soundMount] = useState(() => document.createElement('div'))
  const soundInToolbar = Boolean(soundAnchor?.closest('.focus-watch-toolbar'))
  const soundInSidebar = Boolean(soundAnchor?.closest('.study-camera-layout__sound'))
  const soundDocked = soundInToolbar || soundInSidebar || Boolean(soundAnchor?.closest('.focus-room__camera-controls'))
  useLayoutEffect(() => {
    const target = soundDocked ? soundAnchor?.parentElement : soundHomeRef.current
    if (!target || soundMount.parentElement === target) return
    if (typeof target.moveBefore === 'function' && soundMount.isConnected && target.isConnected) target.moveBefore(soundMount, null)
    else target.appendChild(soundMount)
    return () => {
      const home = soundHomeRef.current
      if (home && soundMount.parentElement !== home) {
        if (typeof home.moveBefore === 'function' && soundMount.isConnected && home.isConnected) home.moveBefore(soundMount, null)
        else home.appendChild(soundMount)
      }
    }
  }, [soundAnchor, soundDocked, soundMount])
  const [watchState, setWatchState] = useState(null)
  const [watchOpen, setWatchOpen] = useState(false)
  const [playlist, setPlaylist] = useState(null)
  const layerPlayers = useRef(new Map())
  useEffect(() => {
    const request = new AbortController()
    api.get('/api/focus-watch', { signal: request.signal }).then(({ data }) => setWatchState(data.state)).catch(() => {})
    return () => request.abort()
  }, [userId])

  async function saveWatch(state) {
    const { data } = await api.put('/api/focus-watch', state)
    setWatchState(data.state)
    return data.state
  }
  useEffect(() => {
    let active = true
    readMedia(userId).then((data) => {
      if (!active || !data || selectionRef.current !== defaults) return
      selectionRef.current = { ...defaults, ...data }
      setSelection(selectionRef.current)
      setPlayingLayers(data.playingLayers || [])
    }).catch(() => {})
    return () => { active = false }
  }, [userId])

  useLayoutEffect(() => {
    if (!soundAnchor) return
    if (soundDocked) { soundAnchor.style.removeProperty('height'); return }
    let frame
    let active = true
    function measure() {
      if (!active) return
      const inFlow = Boolean(soundAnchor.closest('.study-camera-layout__sound, .focus-watch-toolbar, .focus-room__camera-controls, [data-mobile-header="true"]:not(.focus-room--compact):not(.focus-room--camera)'))
      if (inFlow) {
        const measured = soundPlayerRef.current?.getBoundingClientRect().height || 48
        const height = `${Math.ceil(measured)}px`
        if (soundAnchor.style.height !== height) soundAnchor.style.height = height
      } else if (soundAnchor.style.height) soundAnchor.style.removeProperty('height')
      const rect = soundAnchor.getBoundingClientRect()
      if (!rect.width && !rect.height && !soundAnchor.getClientRects().length) { setSoundPosition(null); return }
      const next = { left: rect.left, ...(inFlow ? {top: rect.top, width: rect.width, maxWidth: rect.width} : {bottom: window.innerHeight - rect.top}) }
      setSoundPosition((current) => current?.left === next.left && current?.bottom === next.bottom && current?.top === next.top && current?.width === next.width ? current : next)
    }
    const schedule = () => { if (!active) return; cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) }
    measure()
    const stage = soundAnchor.closest('.focus-room')
    const observer = new ResizeObserver(schedule)
    observer.observe(soundAnchor)
    if (soundAnchor.parentElement) observer.observe(soundAnchor.parentElement)
    if (stage) observer.observe(stage)
    if (soundPlayerRef.current) observer.observe(soundPlayerRef.current)
    // Camera speakers, filmstrip, and timer can move the slot without resizing it.
    stage?.querySelectorAll('.study-camera-layout, .study-camera-layout__sidebar, .study-camera-layout__scroll, .study-camera-layout__dock, .focus-room__camera-controls').forEach(element => observer.observe(element))
    const changes = new MutationObserver(schedule)
    if (stage) changes.observe(stage, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden','open','data-camera-view']})
    document.fonts?.ready.then(schedule)
    window.addEventListener('resize', schedule); window.addEventListener('scroll', schedule, true); document.addEventListener('fullscreenchange', schedule)
    return () => { active = false; cancelAnimationFrame(frame); observer.disconnect(); changes.disconnect(); window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, true); document.removeEventListener('fullscreenchange', schedule) }
  }, [soundAnchor, soundDocked])



  const visible = Object.fromEntries(['background', 'sound'].map((kind) => {
    const media = kind === 'background' ? focusBackgroundForViewport(selection, mobileViewport) : selection[kind]
    return [kind, !media || (media.source === 'device' && !premium) ? defaults[kind] : media]
  }))
  const canvasColor = /^#[a-f\d]{6}$/i.test(selection.youtubeCanvasColor ?? '') ? selection.youtubeCanvasColor : null
  if (visible.sound.source === 'site' && visible.sound.type !== 'silent') {
    const savedId = visible.sound.id ?? visible.sound.url?.match(/\/(window-rain|forest-wind)\.wav$/)?.[1]
    const track = catalog.tracks.find(({ id }) => id === savedId)
    visible.sound = track?.url && (!track.premium || premium) ? track : defaults.sound
  }

  async function choose(kind, media) {
    if ((media.source === 'device' || media.premium) && !premium) { upgrade('Personal media'); return }
    if (kind === 'background' && media.type === 'youtube') {
      const items = premium ? [...(watchState?.items || []), media] : [media]
      await saveWatch({ items, index: Math.max(0, items.length - 1), playing: true, position: 0 })
      return
    }
    if (kind === 'sound') {
      const source=musicSourceKey(media)
      setPlayRequest(media.autoplay&&source?{source,id:++playSequence.current}:null)
      const {autoplay,...preference}=media
      media=preference
    }
    if (kind === 'sound' && media.type === 'silent') {
      layerPlayers.current.forEach((player) => player.pause()); setPlayingLayers([]); saveSelection({ sound: media, playingLayers: [] }); return
    }
    if (kind === 'sound' && media.id) {
      layerPlayers.current.get(media.id)?.pause()
      setPlayingLayers((items) => items.filter((id) => id !== media.id))
    }
    saveSelection(kind === 'background' ? focusBackgroundChange(selectionRef.current, mobileViewport, media) : { [kind]: media })
  }

  function saveSelection(change) {
    const next = { ...selectionRef.current, ...change }
    selectionRef.current = next
    setSelection(next)
    saveMedia(userId, next).catch(() => { if (selectionRef.current === next) setStorageError(true) })
  }

  const playableLayers = catalog.tracks.filter((track) => track.type === 'audio' && track.category !== 'music' && track.url && (!track.premium || premium))
  const activeLayers = playingLayers.filter((id) => playableLayers.some((track) => track.id === id))

  function toggleLayer(id) {
    if (catalog.tracks.find((track) => track.id === id)?.premium && !premium) { upgrade('Premium sounds'); return }
    const player = layerPlayers.current.get(id)
    if (!player) return
    setLayerError('')
    if (playingLayers.includes(id)) {
      player.pause()
      const ids = playingLayers.filter((item) => item !== id); setPlayingLayers(ids); saveSelection({ playingLayers: ids })
      return
    }
    const ids = [...playingLayers, id]; setPlayingLayers(ids); saveSelection({ playingLayers: ids })
    player.volume = 0.45
    player.play().catch((error) => {
      if (error.name !== 'AbortError') setLayerError('Couldn’t play this sound. Try again.')
    })
  }

  function toggleLayersPlayback() {
    for (const id of activeLayers) {
      const player = layerPlayers.current.get(id)
      if (!player) continue
      if (layersPlaying) player.pause()
      else player.play().catch(() => setLayerError('Press Play to allow sound in this browser.'))
    }
  }
  function refreshLayerPlayback() { setLayersPlaying([...layerPlayers.current.values()].some((player) => !player.paused)) }

  return <>
    {children({
      openMedia: (category) => setOpen(category === 'sound' ? 'sound' : 'background'),
      backgroundSelection: visible.background,
      openWatch: () => setWatchOpen(true),
      personalWatchState: watchState,
      watch: watchState?.enabled !== false && watchState?.items?.length ? <FocusWatch onEnd={() => saveWatch({ ...watchState, enabled: false, playing: false }).catch(() => toast.error('Could not end Watch. Try again.'))} onPlaylist={setPlaylist} state={watchState} onQueue={() => setWatchOpen(true)} onChange={(state) => saveWatch(state).catch(() => toast.error('Could not update Watch. Try again.'))} /> : null,
      sound: <span ref={setSoundAnchor} className="block" aria-hidden="true" />,
      backdrop: <FocusBackground key={`${visible.background.label}:${visible.background.url ?? visible.background.file?.lastModified ?? ''}`}
        media={visible.background.type === 'youtube' ? defaults.background : visible.background} canvasColor={canvasColor} onCanvasColor={(color) => saveSelection({ youtubeCanvasColor: color })} />,
      backdropColor: visible.background.type === 'color' ? visible.background.color : visible.background.type === 'youtube' ? canvasColor : null,
      backdropActive: ['image', 'video'].includes(visible.background.type),
    })}
    <div ref={soundHomeRef} className="contents" />
    {createPortal(<div ref={soundPlayerRef} hidden={!surfaceVisible || (!soundDocked && !soundPosition)} data-in-flow={soundDocked || soundPosition?.width !== undefined || undefined} data-sidebar={soundInSidebar || undefined} data-watch-toolbar={soundInToolbar || undefined} className={`focus-media__persistent-player ${soundDocked ? 'relative w-full min-w-0' : 'fixed z-[85] max-w-[calc(100vw-2rem)]'}`} style={soundDocked ? undefined : soundPosition || undefined}>
      <MusicPlayer key={visible.sound.url ?? `${visible.sound.label}:${visible.sound.file?.lastModified || ''}`} media={visible.sound} tracks={catalog.tracks} surfaceVisible={surfaceVisible} playRequest={matchingMusicRequest(playRequest,visible.sound)} onConsumePlayRequest={id=>setPlayRequest(current=>current?.id===id?null:current)}
        playingLayers={activeLayers} layersPlaying={layersPlaying} onToggleLayer={toggleLayer} onSelect={(track) => choose('sound', track)} onPicker={() => setOpen('sound')}
        onLayerVolume={(volume) => layerPlayers.current.forEach((player) => { player.volume = volume })} onToggleLayersPlayback={toggleLayersPlayback} onMuteLayers={(muted) => layerPlayers.current.forEach((player) => { player.muted = muted })} />
    </div>, soundMount)}
    {playableLayers.map(({ id, url }) => <audio key={id} src={url} loop preload="none" hidden
      ref={(element) => {
        if (element) layerPlayers.current.set(id, element)
        else layerPlayers.current.delete(id)
      }}
      onPlay={refreshLayerPlayback}
      onPause={refreshLayerPlayback}
      onError={() => setPlayingLayers((layers) => layers.filter((layer) => layer !== id))} />)}
    {storageError && <p className="focus-media__storage-error" role="status">{uiT("This selection may be lost when you close the browser.")}</p>}
    {watchOpen && <WatchQueueEditor playlist={playlist} state={watchState} premium={premium} onChange={saveWatch} onClose={() => setWatchOpen(false)} />}
    {open && <MediaPicker premium={premium} selection={visible} tracks={catalog.tracks} catalogStatus={catalog.status} soundOnly={false}
      playingLayers={activeLayers} onToggleLayer={toggleLayer} layerError={layerError}
      initialCategory={open} onSelect={choose} onClose={() => setOpen(null)} retryCatalog={refreshCatalog}
      mobileViewport={mobileViewport} separateMobileBackground={Boolean(selection.mobileBackground)}
      onSeparateMobileBackground={(enabled) => saveSelection({ mobileBackground: enabled ? selectionRef.current.background ?? defaults.background : null })} />}
  </>
}


