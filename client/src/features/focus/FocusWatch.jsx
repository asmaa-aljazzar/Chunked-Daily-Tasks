import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useEffectEvent, useRef } from 'react'
import Icon from '../../components/ui/Icon'
import useEmbeddedPlayer from './useEmbeddedPlayer'

export default function FocusWatch({ state, onChange, onQueue, onPlaylist, onEnd, shared = false, editable = true }) {
  const {t:uiT} = useUiI18n()

  const host = useRef(null)
  const handledEnd = useRef('')
  const media = state?.items?.[state.index || 0] || { type: 'youtube', url: null, label: 'Watch' }
  const player = useEmbeddedPlayer(media, host, Boolean(media.url))
  const { ready, play, pausePlayback, seek, getPosition, ended, playlist, playlistIndex, playAt } = player
  const syncing = useRef(0)
  const pendingPlaylist = useRef(null)
  const updatedAt = state?.updated_at
  const position = state?.position || 0
  const playing = Boolean(state?.playing)
  const playlistTrack = state?.playlist_index || 0
  useEffect(() => { onPlaylist?.({ url: media.url, ids: playlist, index: playlistIndex }) }, [onPlaylist, media.url, playlist, playlistIndex])
  const synchronize = useEffectEvent(() => {
    if (!ready) return
    syncing.current = Date.now() + 1500
    if (/[?&]list=/.test(media.url) && playlistTrack !== playlistIndex) { pendingPlaylist.current = playlistTrack; playAt(playlistTrack); return }
    const target = position + (playing && updatedAt ? Math.max(0, (Date.now() - updatedAt) / 1000) : 0)
    if (Math.abs(getPosition() - target) > 2) seek(target)
    if (playing) play(); else pausePlayback()
  })
  useEffect(() => { synchronize() }, [ready, updatedAt, position, playing, playlistTrack, media.url])
  useEffect(() => { if (pendingPlaylist.current === playlistIndex) { pendingPlaylist.current = null; synchronize() } }, [playlistIndex])
  const reconcile = useEffectEvent(() => {
    if (!ready || Date.now() < syncing.current) return
    const expected = position + (playing && updatedAt ? Math.max(0, (Date.now() - updatedAt) / 1000) : 0)
    const actual = getPosition()
    const differs = Math.abs(actual - expected) > 4 || player.playing !== playing || playlistIndex !== playlistTrack
    if (!differs) return
    if (editable) {
      syncing.current = Date.now() + 1500
      onChange({ ...state, position: actual, playing: player.playing, playlist_index: playlistIndex })
    } else {
      if (playlistIndex !== playlistTrack) playAt(playlistTrack)
      else { if (Math.abs(actual - expected) > 4) seek(expected); if (playing) play(); else pausePlayback() }
    }
  })
  useEffect(() => { if (!shared) return; const tick = setInterval(reconcile, 2000); return () => clearInterval(tick) }, [shared])
  useEffect(() => {
    if (!ended || !editable) return
    const key = `${media.url}:${ended}`
    if (handledEnd.current === key) return
    handledEnd.current = key
    if (/[?&]list=/.test(media.url) && playlistIndex < playlist.length - 1) return
    const index = (state.index || 0) + 1
    onChange(index < state.items.length ? { ...state, index, position: 0, playing: true } : { ...state, position: 0, playing: false })
  }, [ended, editable, media.url, onChange, state, playlistIndex, playlist.length])
  if (!media.url) return null
  function skip(direction) {
    if (/[?&]list=/.test(media.url)) return onChange({ ...state, playlist_index: Math.max(0, Math.min(playlist.length - 1, playlistIndex + direction)), position: 0, playing: true })
    const index = Math.max(0, Math.min(state.items.length - 1, (state.index || 0) + direction))
    onChange({ ...state, index, position: 0, playing: true })
  }
  return <section className="overflow-hidden rounded-[1.5rem] border-[.65rem] border-[var(--theme-ink,#253a30)] bg-black shadow-xl" aria-label={shared ? uiT("Watch together") : uiT("Watch")}>
    <div ref={host} className="focus-watch__screen aspect-video w-full" />
    <div className="flex flex-wrap items-center gap-2 bg-[var(--theme-surface)] px-3 py-2 text-[var(--theme-text)]">
      <span className="min-w-0 flex-1 truncate text-xs font-semibold">{shared ? uiT("Watch together") : uiT("Watch")} · {media.label}</span>
      <button type="button" aria-label={uiT("Previous video")} disabled={!editable || !ready} className="focus-room__secondary focus-room__icon" onClick={() => skip(-1)}><Icon name="left" size={16} /></button>
      <button type="button" aria-label={playing ? uiT("Pause video") : uiT("Play video")} disabled={!ready} className="focus-room__secondary focus-room__icon" onClick={() => editable ? onChange({ ...state, playing: !playing, position: getPosition() }) : play()}><Icon name={playing ? 'pause' : 'play'} size={17} /></button>
      <button type="button" aria-label={uiT("Next video")} disabled={!editable || !ready} className="focus-room__secondary focus-room__icon" onClick={() => skip(1)}><Icon name="right" size={16} /></button>
      <button type="button" className="focus-room__secondary text-xs" onClick={onQueue}>{uiT("Videos") + " "}{state.items.length > 1 ? `(${state.items.length})` : ''}</button>
      {onEnd && <button type="button" onClick={onEnd} className="focus-room__secondary focus-room__icon" aria-label={shared && editable ? uiT("End Watch together") : uiT("End Watch")} title={shared && editable ? uiT("End Watch together") : uiT("End Watch")}><Icon name="close" size={17} /></button>}
    </div>
    {player.unavailable && <p role="alert" className="m-0 bg-[var(--theme-surface)] p-3 text-xs text-[var(--theme-text)]">{uiT("This video cannot be embedded. Choose another video.")}</p>}
  </section>
}
