import { useEffect, useRef, useState } from 'react'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import DropdownMenu from '../../components/ui/DropdownMenu'
import api from '../../api'
import useEmbeddedPlayer from './useEmbeddedPlayer'
import { deviceMedia, fileAccept, linkedMedia, readMedia, saveMedia } from './focusMediaSources'

const base = import.meta.env.BASE_URL
const builtIn = {
  background: [
    { source: 'site', type: 'theme', label: 'Chunked theme' },
    { source: 'site', type: 'image', url: `${base}focus/rainy-window.png`, label: 'Rainy window' },
    { source: 'site', type: 'image', url: `${base}focus/rainy-window.png`, label: 'Rainy window in motion', animated: true },
    { source: 'site', type: 'video', label: 'Autumn cabin fireplace',
      url: 'https://cdn.pixabay.com/video/2025/12/24/324169_large.mp4', ambience: 'fireplace' },
  ],
  sound: [
    { source: 'site', type: 'silent', label: 'Quiet' },
  ],
}
const defaults = { background: builtIn.background[1], sound: builtIn.sound[0] }

function useMediaUrl(media) {
  const file = media.source === 'device' ? media.file : null
  const [local, setLocal] = useState(null)
  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setLocal({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])
  return file ? (local?.file === file ? local.url : null) : media.url
}

function Embed({ media }) {
  return <iframe className={`focus-media__embed focus-media__embed--${media.type}`}
    title={media.label} src={media.url} loading="lazy" allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
    allowFullScreen referrerPolicy="strict-origin-when-cross-origin" height={media.type === 'spotify' ? (media.expanded ? 352 : 152) : undefined} />
}

function VideoBackdrop({ url, ambience }) {
  const player = useRef(null)
  const soundtrack = useRef(null)
  const [failed, setFailed] = useState(false)
  const [muted, setMuted] = useState(true)
  const label = muted ? 'Unmute background' : 'Mute background'

  function toggleSound() {
    const video = player.current
    if (ambience) {
      const audio = soundtrack.current
      if (!audio) return
      if (muted) {
        audio.volume = 0.45
        audio.play().then(() => setMuted(false)).catch(() => setMuted(true))
      } else {
        audio.pause()
        setMuted(true)
      }
      return
    }
    video.muted = !muted
    setMuted(video.muted)
    if (video.paused) video.play().catch(() => {})
  }

  return <>
    <div className="focus-media__backdrop" aria-hidden="true">
      <video ref={player} src={url} muted={Boolean(ambience) || muted} playsInline loop autoPlay disablePictureInPicture
        onError={() => { setFailed(true); soundtrack.current?.pause() }} />
    </div>
    {ambience && <audio ref={soundtrack} src={api.getUri({ url: `/api/focus-sounds/${ambience}` })}
      loop preload="none" hidden />}
    {failed ? <span className="focus-media__video-control" role="status">Background video unavailable</span>
      : <button type="button" className="focus-media__video-control focus-room__secondary focus-room__icon"
        aria-label={label} title={label} onClick={toggleSound}><Icon name={muted ? 'soundOff' : 'sound'} size={18} /></button>}
  </>
}

function YouTubeScene({ media, canvasColor, onCanvasColor }) {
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
  return <section className="focus-media__youtube-scene" aria-label="YouTube scene">
    <div className="focus-media__scene-tools">
      <label className="inline-flex items-center gap-2 text-xs font-semibold">
        <input type="color" aria-label="Page color" value={canvasColor || '#f6f5ee'}
          onChange={(event) => onCanvasColor(event.target.value)} />
        Page color
      </label>
      {canvasColor && <button type="button" className="focus-room__secondary" onClick={() => onCanvasColor(null)}>Use theme color</button>}
      {!player.unavailable && <button type="button" className="focus-room__secondary focus-room__icon ms-auto"
        aria-label={label} title={label} disabled={!ready} onClick={() => {
          player.toggleMute()
          if (!player.playing) play()
        }}><Icon name={player.muted ? 'soundOff' : 'sound'} size={18} /></button>}
    </div>
    <div className="focus-media__youtube-frame"><div ref={host} className="focus-media__youtube-host" /></div>
    {player.unavailable && <p role="status">Couldn’t load this YouTube scene.</p>}
  </section>
}

function Background({ media, canvasColor, onCanvasColor }) {
  const url = useMediaUrl(media)
  const [failed, setFailed] = useState(false)
  if (!url) return null
  if (media.type === 'youtube') return <YouTubeScene key={url} media={media} canvasColor={canvasColor} onCanvasColor={onCanvasColor} />
  if (media.type === 'video') return <VideoBackdrop key={url} url={url} ambience={media.ambience} />
  if (failed) return null
  return <div className="focus-media__backdrop">
    <img className="focus-media__photo" src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    {media.animated && <span className="focus-media__rain" aria-hidden="true" />}
  </div>
}

function MusicPlayer({ media, tracks, playingLayers, onSelect, onToggleLayer, onPicker }) {
  const url = useMediaUrl(media)
  const [showEmbed, setShowEmbed] = useState(false)
  const [activated, setActivated] = useState(false)
  const embedRef = useRef(null)
  const playerHost = useRef(null)
  const barRef = useRef(null)
  const external = media.type === 'spotify' || media.type === 'youtube'
  const youtube = media.type === 'youtube'
  const preparing = external && (activated || !youtube)
  const player = useEmbeddedPlayer(media, playerHost, preparing)
  const soundOptions = [defaults.sound, ...tracks].map((track) => {
    if (track.type === 'audio') return {
      label: track.premium ? `${track.label} · Premium` : track.label,
      icon: playingLayers.includes(track.id) ? 'check' : undefined,
      disabled: !track.url,
      onSelect: () => onToggleLayer(track.id),
    }
    return {
      label: track.label,
      icon: (track.id ? track.id === media.id : track.type === media.type) ? 'check' : undefined,
      onSelect: () => onSelect(track),
    }
  })

  function toggleEmbed() {
    if (showEmbed && youtube) player.pausePlayback()
    setActivated(true)
    setShowEmbed(!showEmbed)
  }

  const pausePlayback = player.pausePlayback

  useEffect(() => {
    if (!showEmbed || !external || !url) return
    function closeOutside(event) {
      if (embedRef.current?.contains(event.target) || barRef.current?.contains(event.target)) return
      if (youtube) pausePlayback()
      setShowEmbed(false)
    }
    document.addEventListener('pointerdown', closeOutside, true)
    return () => document.removeEventListener('pointerdown', closeOutside, true)
  }, [external, pausePlayback, showEmbed, url, youtube])

  useEffect(() => {
    if (!youtube || !player.ready || !embedRef.current || typeof IntersectionObserver !== 'function') return
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) pausePlayback()
    })
    observer.observe(embedRef.current)
    return () => observer.disconnect()
  }, [pausePlayback, player.ready, youtube])

  return <section className="focus-media__music" aria-label="Focus music player">
    {external && url && <div ref={embedRef} className="focus-media__music-embed" hidden={!showEmbed}>
      <div ref={playerHost} />
      {player.unavailable && (!youtube || showEmbed) && <Embed media={media} />}
      {preparing && !player.ready && !player.unavailable && <p role="status" className="text-sm text-muted">Loading player…</p>}
    </div>}
    <div ref={barRef} className="focus-media__music-bar">
      <DropdownMenu portal portalAlign="left" label={`Sound source · ${media.label}`}
        triggerClassName="focus-room__secondary focus-media__sound-source"
        trigger={<><Icon name="music" size={17} /><span className="focus-media__track" title={media.label}>{media.label}</span>
          {playingLayers.length > 0 && <span className="text-xs tabular-nums">+{playingLayers.length}</span>}
          <Icon name="chevron-down" size={14} /></>}
        menuClassName="w-64"
        items={[...soundOptions, { label: 'Sound settings', icon: 'settings', onSelect: onPicker }]} />
      {external && <>
        <button type="button" className="focus-room__secondary focus-room__icon"
          aria-label={player.playing ? 'Pause music' : 'Play music'} title={player.playing ? 'Pause music' : 'Play music'}
          disabled={preparing && !player.ready && !player.unavailable}
          onClick={() => {
            if (player.unavailable || (youtube && !showEmbed)) {
              setActivated(true)
              setShowEmbed(true)
              return
            }
            player.togglePlayback()
          }}><Icon name={player.playing ? 'pause' : 'play'} size={17} /></button>
        {youtube && player.ready && <>
          <button type="button" className="focus-room__secondary focus-room__icon" onClick={player.toggleMute}
            aria-label={player.muted ? 'Unmute music' : 'Mute music'}><Icon name={player.muted ? 'soundOff' : 'sound'} size={17} /></button>
          <input type="range" className="focus-media__volume" aria-label="YouTube volume" min="0" max="100"
            value={player.volume} onChange={(event) => player.changeVolume(Number(event.target.value))} />
        </>}
        {!youtube && <button type="button" className="focus-room__secondary whitespace-nowrap" aria-expanded={showEmbed}
          onClick={toggleEmbed}>{showEmbed ? 'Hide player' : 'Open player'}</button>}
      </>}
      {!external && url && <audio aria-label={media.label} src={url} controls loop preload="metadata" />}
    </div>
  </section>
}

function MediaPicker({ premium, selection, tracks, catalogStatus, retryCatalog, initialCategory, onSelect, onClose, playingLayers, onToggleLayer, layerError }) {
  const [category, setCategory] = useState(initialCategory)
  const [value, setValue] = useState('')
  const [format, setFormat] = useState('image')
  const [error, setError] = useState('')
  const [linkError, setLinkError] = useState('')
  const [linkStatus, setLinkStatus] = useState('')

  function choose(media) {
    setError('')
    onSelect(category, media)
    setValue('')
  }

  function useLink(event) {
    event.preventDefault()
    setLinkStatus('')
    try {
      const media = linkedMedia(value, category, format)
      choose(media)
      setLinkError('')
      setLinkStatus(category === 'sound' ? 'Sound selected. Choose Done, then Open player.' : 'Background selected.')
    } catch (failure) {
      setLinkError(failure.message)
    }
  }

  function useFile(event) {
    const [file] = event.target.files
    event.target.value = ''
    if (!premium || !file) return
    try { choose(deviceMedia(file, category)) } catch (failure) { setError(failure.message) }
  }

  const ambient = tracks.filter((track) => track.type === 'audio')
  const sceneSound = selection.background.source === 'site' && selection.background.type === 'image'
    ? ambient.find(({ id }) => id === 'window-rain') : null

  return <Modal title="Background & sound" className="focus-media__drawer" rightInset={0} onClose={onClose}
    titleAside={<button type="button" className="focus-room__secondary focus-room__icon" aria-label="Close background and sound" onClick={onClose}><Icon name="close" size={17} /></button>}>
    <div className="focus-media__picker">
      <div className="focus-room__phases" role="group" aria-label="Media category">
        {Object.entries({ background: 'Background', sound: 'Sounds' }).map(([key, label]) =>
          <button key={key} type="button" aria-pressed={category === key} onClick={() => {
            setCategory(key)
            setValue('')
            setError('')
            setLinkError('')
            setLinkStatus('')
          }}>{label}</button>)}
      </div>
      <p className="focus-media__selected">Selected: {selection[category].label}</p>
      <fieldset className="focus-media__group">
        <legend>{category === 'sound' ? 'Music' : 'From Chunked'}</legend>
        {category === 'sound' && catalogStatus === 'loading' && <p role="status">Loading sounds…</p>}
        {category === 'sound' && catalogStatus === 'error' && <p role="alert">
          Couldn’t load sounds. <button type="button" className="underline" onClick={retryCatalog}>Retry</button>
        </p>}
        <div className="focus-media__options">{(category === 'sound' ? [...builtIn.sound, ...tracks.filter((track) => track.type !== 'audio')] : builtIn.background).map((media) => <button type="button"
          className="focus-room__secondary" key={media.label}
          disabled={media.premium && !premium}
          aria-pressed={selection[category].source === 'site' && selection[category].label === media.label}
          onClick={() => choose(media)}>{media.label}{media.premium && <small className="ms-2">Premium</small>}</button>)}</div>
      </fieldset>
      {category === 'sound' && ambient.length > 0 && <fieldset className="focus-media__group">
        <legend>Ambient sounds</legend>
        <div className="focus-media__options">{ambient.map((track) => <button type="button" key={track.id}
          className="focus-room__secondary" disabled={!track.url || (track.premium && !premium)}
          aria-pressed={playingLayers.includes(track.id)} onClick={() => onToggleLayer(track.id)}>
          {track.label}{track.premium && <small className="ms-2">Premium</small>}
        </button>)}</div>
      </fieldset>}
      {category === 'background' && sceneSound && <div className="focus-media__group">
        <button type="button" className="focus-room__secondary justify-self-start"
          aria-pressed={playingLayers.includes(sceneSound.id)} onClick={() => onToggleLayer(sceneSound.id)}>
          {playingLayers.includes(sceneSound.id) ? 'Pause background rain' : 'Play background rain'}
        </button>
      </div>}
      {layerError && <p role="alert" className="text-[var(--theme-danger)]">{layerError}</p>}
      <form className="focus-media__group" onSubmit={useLink}>
        <label htmlFor="focus-media-link">{category === 'sound' ? 'YouTube or Spotify link' : 'YouTube, photo, or video link'}</label>
        <input className="focus-media__input" id="focus-media-link" type="url" required placeholder="https://…" value={value}
          aria-invalid={Boolean(linkError)} aria-describedby={linkError ? 'focus-media-link-error' : undefined}
          onChange={(event) => {
            setValue(event.target.value)
            setLinkError('')
            setLinkStatus('')
          }} />
        {linkError && <p id="focus-media-link-error" role="alert" className="text-[var(--theme-danger)]">{linkError}</p>}
        {linkStatus && <p role="status" className="text-muted">{linkStatus}</p>}
        <div className="focus-media__options">
          {category === 'background' && <DropdownMenu label={`Direct link format · ${format === 'image' ? 'Photo' : 'Video'}`}
            triggerClassName="focus-room__secondary inline-flex items-center gap-2"
            trigger={<>{format === 'image' ? 'Photo' : 'Video'} <Icon name="chevron-down" size={15} /></>}
            menuClassName="left-0! right-auto! w-32"
            items={[
              { label: 'Photo', icon: format === 'image' ? 'check' : undefined, onSelect: () => setFormat('image') },
              { label: 'Video', icon: format === 'video' ? 'check' : undefined, onSelect: () => setFormat('video') },
            ]} />}
          <button type="submit" className="focus-room__secondary">Use link</button>
        </div>
      </form>
      <div className="focus-media__group">
        <label htmlFor="focus-media-file">From your device <small>Premium</small></label>
        <input id="focus-media-file" type="file" accept={fileAccept[category]} disabled={!premium} onChange={useFile} />
        {premium && <p>Files are saved in this browser.</p>}
      </div>
      {error && <p role="alert" className="text-[var(--theme-danger)]">{error}</p>}
      <button type="button" className="focus-room__primary justify-self-end" onClick={onClose}>Done</button>
    </div>
  </Modal>
}

export default function FocusMedia({ userId, premium, children }) {
  const [selection, setSelection] = useState(defaults)
  const selectionRef = useRef(defaults)
  const [open, setOpen] = useState(null)
  const [catalog, setCatalog] = useState({ status: 'loading', tracks: [] })
  const [catalogRetry, setCatalogRetry] = useState(0)
  const [storageError, setStorageError] = useState(false)
  const [playingLayers, setPlayingLayers] = useState([])
  const [layerError, setLayerError] = useState('')
  const layerPlayers = useRef(new Map())
  useEffect(() => {
    let active = true
    readMedia(userId).then((data) => {
      if (!active || !data || selectionRef.current !== defaults) return
      selectionRef.current = data
      setSelection(data)
    }).catch(() => {})
    return () => { active = false }
  }, [userId])

  useEffect(() => {
    const controller = new AbortController()
    api.get('/api/focus-sounds', { signal: controller.signal }).then(({ data }) => {
      const tracks = data.sounds.map(({ path, ...track }) => ({
        ...track, source: 'site', url: path ? api.getUri({ url: path }) : track.url,
      }))
      if (!controller.signal.aborted) setCatalog({ status: 'ready', tracks })
    }).catch(() => {
      if (!controller.signal.aborted) setCatalog({ status: 'error', tracks: [] })
    })
    return () => controller.abort()
  }, [userId, premium, catalogRetry])

  const visible = Object.fromEntries(['background', 'sound'].map((kind) => {
    const media = selection[kind]
    return [kind, !media || (media.source === 'device' && !premium) ? defaults[kind] : media]
  }))
  const canvasColor = /^#[a-f\d]{6}$/i.test(selection.youtubeCanvasColor ?? '') ? selection.youtubeCanvasColor : null
  if (visible.sound.source === 'site' && visible.sound.type !== 'silent') {
    const savedId = visible.sound.id ?? visible.sound.url?.match(/\/(window-rain|forest-wind)\.wav$/)?.[1]
    const track = catalog.tracks.find(({ id }) => id === savedId)
    visible.sound = track?.url && (!track.premium || premium) ? track : defaults.sound
  }

  function choose(kind, media) {
    if ((media.source === 'device' || media.premium) && !premium) return
    saveSelection({ [kind]: media })
  }

  function saveSelection(change) {
    const next = { ...selectionRef.current, ...change }
    selectionRef.current = next
    setSelection(next)
    saveMedia(userId, next).catch(() => { if (selectionRef.current === next) setStorageError(true) })
  }

  const playableLayers = catalog.tracks.filter((track) => track.type === 'audio' && track.url && (!track.premium || premium))
  const activeLayers = playingLayers.filter((id) => playableLayers.some((track) => track.id === id))

  function toggleLayer(id) {
    const player = layerPlayers.current.get(id)
    if (!player) return
    setLayerError('')
    if (!player.paused) {
      player.pause()
      return
    }
    player.volume = 0.45
    player.play().catch((error) => {
      if (error.name !== 'AbortError') setLayerError('Couldn’t play this sound. Try again.')
    })
  }

  return <>
    {children({
      openMedia: () => setOpen('background'),
      sound: <MusicPlayer key={visible.sound.url ?? visible.sound.label} media={visible.sound}
        tracks={catalog.tracks}
        playingLayers={activeLayers} onToggleLayer={toggleLayer} onSelect={(track) => choose('sound', track)}
        onPicker={() => setOpen('sound')} />,
      backdrop: <Background key={`${visible.background.label}:${visible.background.url ?? visible.background.file?.lastModified ?? ''}`}
        media={visible.background} canvasColor={canvasColor} onCanvasColor={(color) => saveSelection({ youtubeCanvasColor: color })} />,
      backdropColor: visible.background.type === 'youtube' ? canvasColor : null,
      backdropActive: ['image', 'video'].includes(visible.background.type),
    })}
    {playableLayers.map(({ id, url }) => <audio key={id} src={url} loop preload="none" hidden
      ref={(element) => {
        if (element) layerPlayers.current.set(id, element)
        else layerPlayers.current.delete(id)
      }}
      onPlay={() => setPlayingLayers((layers) => layers.includes(id) ? layers : [...layers, id])}
      onPause={() => setPlayingLayers((layers) => layers.filter((layer) => layer !== id))}
      onError={() => setPlayingLayers((layers) => layers.filter((layer) => layer !== id))} />)}
    {storageError && <p className="focus-media__storage-error" role="status">This selection may be lost when you close the browser.</p>}
    {open && <MediaPicker premium={premium} selection={visible} tracks={catalog.tracks} catalogStatus={catalog.status}
      playingLayers={activeLayers} onToggleLayer={toggleLayer} layerError={layerError}
      initialCategory={open} onSelect={choose} onClose={() => setOpen(null)} retryCatalog={() => {
        setCatalog({ status: 'loading', tracks: [] })
        setCatalogRetry((value) => value + 1)
      }} />}
  </>
}


