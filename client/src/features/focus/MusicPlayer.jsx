import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon'
import DropdownMenu from '../../components/ui/DropdownMenu'
import useEmbeddedPlayer from './useEmbeddedPlayer'
import useMediaUrl from './useMediaUrl'

export default function MusicPlayer({ media, tracks, playingLayers, layersPlaying, onToggleLayersPlayback, onMuteLayers, onLayerVolume, onToggleLayer, onSelect, onPicker, playRequest, onConsumePlayRequest, surfaceVisible=true }) {
  const {t:uiT, direction} = useUiI18n()

  const url = useMediaUrl(media)
  const external = ['youtube', 'spotify'].includes(media.type)
  const [showEmbed, setShowEmbed] = useState(false)
  const [activated, setActivated] = useState(false)
  const [pendingPlay,setPendingPlay]=useState(false)
  const consumed=useRef(null)
  const [compact, setCompact] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(45)
  const audio = useRef(null)
  const host = useRef(null)
  const controls = useRef(null)
  const embed = useRef(null)
  const player = useEmbeddedPlayer({ ...media, autoplay:false }, host, external && activated)
  const { ready, play } = player
  const isMuted = external ? player.muted : muted
  const isPlaying = external ? player.playing : url ? playing : layersPlaying
  const activeName = media.type === 'silent' && playingLayers.length ? `${playingLayers.length} sounds` : media.label

  useEffect(()=>{if(!surfaceVisible){setShowEmbed(false);setPendingPlay(false)}},[surfaceVisible])
  useEffect(() => {
    if (!showEmbed) return
    const outside = (event) => { if (!embed.current?.contains(event.target) && !controls.current?.contains(event.target)) setShowEmbed(false) }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [showEmbed])
  useEffect(() => {
    if(!surfaceVisible||playRequest==null||consumed.current===playRequest)return
    if(!external&&!audio.current)return
    consumed.current=playRequest
    onConsumePlayRequest?.(playRequest)
    if(external){setActivated(true);setShowEmbed(true);setPendingPlay(true)}
    else {audio.current.volume=volume/100;audio.current.muted=muted;audio.current.play().catch(()=>{})}
  },[playRequest,external,url,onConsumePlayRequest,surfaceVisible,volume,muted])
  useEffect(()=>{
    if(!surfaceVisible||!external||!ready||!pendingPlay)return
    setPendingPlay(false)
    if(media.type==='spotify'){if(!player.playing)player.togglePlayback()}
    else play()
  },[external,ready,pendingPlay,media.type,player.playing,play,surfaceVisible])
  useEffect(() => {
    if (!audio.current) return
    audio.current.volume = volume / 100; audio.current.muted = muted
  }, [muted, volume, url])

  function toggle() {
    if (!url) return onToggleLayersPlayback()
    if (external) {
      if (!activated || !ready || player.unavailable) { setActivated(true); setShowEmbed(true); setPendingPlay(true); return }
      player.togglePlayback(); return
    }
    if (!audio.current) return
    if (audio.current.paused) audio.current.play().catch(() => {})
    else audio.current.pause()
  }
  function skip(direction) {
    if (external && media.type === 'youtube' && /[?&]list=/.test(url)) return direction > 0 ? player.nextTrack() : player.previousTrack()
    const choices = tracks.filter((item) => item.url && (media.category === 'music' ? item.category === 'music' : true))
    if (!choices.length) return
    const index = choices.findIndex((item) => item.id === media.id || item.url === media.url)
    onSelect({ ...choices[(Math.max(0, index) + direction + choices.length) % choices.length], autoplay: isPlaying })
  }
  const ambientTracks = tracks.filter(item => item.type === 'audio' && item.category !== 'music')
  const libraryTracks = tracks.filter(item => item.type === 'audio' && item.category === 'music')
  const spotifyTracks = tracks.filter(item => item.type === 'spotify')
  const youtubeTracks = tracks.filter(item => item.type === 'youtube')
  const trackOption = item => ({
    label:item.label,
    checked: item.type === 'audio' && item.category !== 'music' ? playingLayers.includes(item.id) : item.url === media.url,
    onSelect: () => item.type === 'audio' && item.category !== 'music' ? onToggleLayer(item.id) : onSelect({...item,autoplay:true}),
  })
  const options = [
    { label: 'Quiet', icon:'soundOff', onSelect: () => onSelect({ source: 'site', type: 'silent', label: 'Quiet' }) },
    ...(ambientTracks.length ? [{label:'Ambient sounds',icon:'sound',items:ambientTracks.map(trackOption)}] : []),
    ...(libraryTracks.length ? [{label:'Music library',icon:'music',items:libraryTracks.map(trackOption)}] : []),
    ...(spotifyTracks.length ? [{label:'Spotify',icon:'globe',items:spotifyTracks.map(trackOption)}] : []),
    ...(youtubeTracks.length ? [{label:'YouTube',icon:'play',items:youtubeTracks.map(trackOption)}] : []),
    ...(external ? [{ label:'Open player', icon:'play', onSelect: () => {setActivated(true);setShowEmbed(true)} }] : []),
    { label: 'Sound settings', icon: 'settings', onSelect: onPicker },
  ]
  return <section className="focus-media__music" aria-label={uiT("Focus music player")}>
    {external && url && <div ref={embed} className="focus-media__music-embed" hidden={!showEmbed}><div ref={host} />{!player.ready && <p className="m-0 p-2 text-xs" role="status">{player.unavailable ? uiT("This player is unavailable.") : uiT("Loading player…")}</p>}</div>}
    {!external && url && <audio ref={audio} src={url} loop preload="metadata" hidden onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />}
    <div ref={controls} className="focus-media__music-bar gap-1! [&>button]:shrink-0" data-compact={compact || undefined}>
      <button type="button" className="focus-room__secondary focus-room__icon focus-media__music-toggle" aria-label={compact ? uiT("Expand music controls") : uiT("Collapse music controls")} title={compact ? uiT("Expand music controls") : uiT("Collapse music controls")} aria-expanded={!compact} onClick={() => setCompact((value) => !value)}><Icon name={compact === (direction !== 'rtl') ? 'right' : 'left'} size={18} /></button>
      {!compact && <button type="button" title={activeName} className="focus-media__track-select hidden w-44 shrink-0 truncate rounded-lg px-2 py-1 text-xs font-medium sm:block" onClick={() => external ? (setActivated(true), setShowEmbed((value) => !value)) : onPicker()}>{activeName}</button>}
      <button type="button" className="focus-room__secondary focus-room__icon focus-media__previous" aria-label={uiT("Previous song")} onClick={() => skip(-1)}><Icon name="left" size={16} /></button>
      <button type="button" className="focus-room__secondary focus-room__icon focus-media__play" aria-label={isPlaying ? uiT("Pause music") : uiT("Play music")} onClick={toggle}><Icon name={isPlaying ? 'pause' : 'play'} size={17} /></button>
      <button type="button" className="focus-room__secondary focus-room__icon focus-media__next" aria-label={uiT("Next song")} onClick={() => skip(1)}><Icon name="right" size={16} /></button>
      <button type="button" className="focus-room__secondary focus-room__icon focus-media__mute" aria-label={isMuted ? uiT("Unmute music") : uiT("Mute music")} aria-pressed={isMuted} onClick={() => { setMuted(!isMuted); onMuteLayers(!isMuted); if (external) player.toggleMute() }}><Icon name={isMuted ? 'soundOff' : 'sound'} size={17} /></button>
      {!compact && <input type="range" min="0" max="100" aria-label={uiT("Music volume")} value={external ? player.volume : volume} onChange={(event) => { const value = Number(event.target.value); if (external) player.changeVolume(value); setVolume(value); onLayerVolume(value / 100) }} className="focus-media__volume-slider hidden w-16 sm:block" />}
      <DropdownMenu portal portalAlign="left" label={uiT("Music sources and settings")} triggerClassName="focus-room__secondary focus-room__icon focus-media__source-menu" trigger={<Icon name="settings" size={16} />} items={options} />
      {!compact && <button type="button" className="focus-room__inline-dismiss focus-media__collapse" aria-label={uiT("Collapse music controls")} onClick={() => setCompact(true)}><Icon name="close" size={14} /></button>}
    </div>
  </section>
}
