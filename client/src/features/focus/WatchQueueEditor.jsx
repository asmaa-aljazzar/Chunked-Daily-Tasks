import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useState } from 'react'
import api from '../../api'
import { linkedMedia } from './focusMediaSources'
import SidePanel from '../../components/ui/SidePanel'
import Icon from '../../components/ui/Icon'
import UpgradeButton from '../billing/UpgradeButton'
import { useUpgrade } from '../billing/UpgradeContext'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useSelector } from 'react-redux'

function WatchThumbnail({ id, playlist = false }) {
  return <span className="relative grid h-12 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-[var(--theme-tint-strong)]" aria-hidden="true">
    <Icon name={playlist ? "music" : "play"} size={22}/>
    {!playlist && /^[A-Za-z0-9_-]{11}$/.test(id || '') && <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy" onError={event=>{event.currentTarget.hidden=true}} className="absolute inset-0 h-full w-full object-cover"/>}
  </span>
}

export default function WatchQueueEditor({ state, premium, editable = true, onChange, onClose, title = 'Watch videos', playlist }) {
  const {t:uiT} = useUiI18n()

  const upgrade = useUpgrade()
  const userId = useSelector((state) => state.auth.user?.id)
  const [links, setLinks] = useModalDraft(modalDraftKey(userId, 'watch-links'), title, '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [titles, setTitles] = useState({})
  const [renaming, setRenaming] = useState(null)
  const [titleDraft, setTitleDraft] = useState('')
  const items = state?.items || []
  function itemIdentity(url) {
    try {
      const parsed = new URL(url)
      const list = parsed.searchParams.get('list')
      return list ? ['playlists', list] : ['videos', parsed.pathname.split('/').at(-1)]
    } catch { return ['', ''] }
  }
  const metadataKey = JSON.stringify({
    videos: [...new Set([...items.map(item => itemIdentity(item.url)).filter(([kind]) => kind === 'videos').map(([,id]) => id), ...(playlist?.ids || [])])].filter(Boolean).slice(0,12),
    playlists: [...new Set(items.map(item => itemIdentity(item.url)).filter(([kind]) => kind === 'playlists').map(([,id]) => id))].filter(Boolean).slice(0,12),
  })
  useEffect(() => {
    const payload = JSON.parse(metadataKey)
    if (!payload.videos.length && !payload.playlists.length) return
    const controller = new AbortController()
    api.post('/api/focus-streaming/youtube/metadata',payload,{signal:controller.signal,timeout:30000}).then(({data}) => setTitles(previous => ({...previous,...data.titles}))).catch(() => {})
    return () => controller.abort()
  }, [metadataKey])
  useEffect(() => {
    if (!playlist?.title) return
    const [kind,id] = itemIdentity(playlist.url)
    const videoId = kind === 'playlists' ? playlist.ids?.[playlist.index] : id
    if (videoId) setTitles(previous => previous['videos:'+videoId] === playlist.title ? previous : {...previous,['videos:'+videoId]:playlist.title})
  }, [playlist?.title,playlist?.url,playlist?.index,playlist?.ids])
  function itemTitle(item) {
    const [kind,id] = itemIdentity(item.url)
    const generic = !item.label || ['YouTube video','YouTube playlist'].includes(item.label)
    const playingTitle = kind === 'videos' && playlist?.url === item.url ? playlist.title : ''
    return (!generic && item.label) || titles[kind+':'+id] || playingTitle || uiT(kind === 'playlists' ? 'YouTube playlist' : 'YouTube video')
  }
  const playlistVisible = playlist?.ids?.length && playlist.url === items[state?.index || 0]?.url
  async function save(next, clear = false) {
    setBusy(true); setError('')
    try { await onChange(next); if(clear) setLinks(''); return true }
    catch (failure) { setError(failure.response?.data?.message || failure.message || 'Could not update Watch.') }
    finally { setBusy(false) }
  }
  function add(event) {
    event.preventDefault()
    const urls = links.trim().split(/\s+/).filter(Boolean)
    if (!urls.length) return
    if (!premium && (urls.length > 1 || urls.some((url) => /[?&]list=/.test(url)))) { upgrade('Watch playlists and video queues'); return }
    let incoming
    try { incoming = urls.map(url => linkedMedia(url,'sound')).map(item => { if(item.type !== 'youtube') throw new Error('Use a YouTube video or playlist link.'); return {url:item.url,label:item.label} }) }
    catch(failure) { setError(failure.message); return }
    const next = premium ? [...items, ...incoming] : incoming
    save({ ...state, items: next, enabled: true, index: premium && items.length ? state.index : 0, playlist_index: premium && items.length ? (state.playlist_index || 0) : 0, position: premium && items.length ? state.position : 0, playing: true }, true)
  }
  return <SidePanel title={title} busy={busy} onClose={onClose}><div className="mt-4 grid gap-4">
    {editable && items.length > 0 && state.enabled === false && <button type="button" disabled={busy} onClick={() => save({ ...state, enabled: true, playing: true })} className="focus-room__primary justify-self-start">{uiT("Resume Watch")}</button>}
    {items.length > 0 && <section className="grid gap-2"><h3 className="m-0 text-sm font-semibold">{uiT("Watch queue")} <span className="text-muted">({items.length})</span></h3>
      <ol className="m-0 grid max-h-[45dvh] list-none gap-2 overflow-y-auto p-0">{items.map((item, index) => {
        const [kind,id] = itemIdentity(item.url)
        const isList = kind === 'playlists'
        const active = index === (state?.index || 0)
        return <li key={`${index}:${item.url}`} className={`grid min-w-0 gap-2 rounded-xl border p-2 ${active ? 'border-[var(--primary)] bg-[var(--theme-tint)]' : 'border-soft bg-[var(--theme-surface)]'}`}>
          <div className="flex min-w-0 items-center gap-2">
            <button type="button" disabled={busy || !editable} aria-current={active ? 'true' : undefined} onClick={() => save({ ...state, index, playlist_index: 0, position: 0, playing: true })} className="flex min-w-0 flex-1 items-center gap-2 text-start">
              <WatchThumbnail id={id} playlist={isList}/>
              <span className="min-w-0"><span className="block break-words text-xs font-semibold">{index+1}. {itemTitle(item)}</span><span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--theme-tint-strong)] px-2 py-0.5 text-[10px] font-semibold">{uiT(isList ? 'Playlist' : 'Video')}</span>{active && <span className="ms-1 text-[10px] font-semibold text-[var(--primary)]">{uiT('Active')}</span>}</span>
            </button>
            {editable && <div className="flex shrink-0 flex-col gap-1">
              <button type="button" disabled={busy} aria-label={uiT("Edit title")} title={uiT("Edit title")} onClick={() => {setRenaming(index);setTitleDraft(itemTitle(item))}} className="grid size-8 place-items-center rounded-full hover:bg-[var(--theme-tint)]"><Icon name="pencil" size={15}/></button>
              <button type="button" disabled={busy} aria-label={uiT("Remove video {value1}", {value1: index + 1})} onClick={() => save({ ...state, items: items.filter((_, at) => at !== index), index: index < (state.index || 0) ? state.index - 1 : index === state.index ? 0 : state.index, playlist_index: index === state.index ? 0 : state.playlist_index, position: index === state.index ? 0 : state.position })} className="grid size-8 place-items-center rounded-full hover:bg-[var(--theme-tint)]"><Icon name="close" size={15}/></button>
            </div>}
          </div>
          {editable && renaming === index && <form className="flex min-w-0 flex-wrap gap-1" onSubmit={async event=> {event.preventDefault();if(!titleDraft.trim())return; const ok=await save({...state,items:items.map((entry,i)=>i===index?{...entry,label:titleDraft.trim()}:entry)});if(ok)setRenaming(null)}}>
            <input aria-label={uiT("Video title")} maxLength={100} autoFocus value={titleDraft} onChange={event=>setTitleDraft(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-soft bg-[var(--theme-surface)] px-2 py-1 text-xs"/>
            <button type="submit" disabled={busy || !titleDraft.trim()} className="focus-room__secondary text-xs">{uiT("Save")}</button><button type="button" onClick={()=>setRenaming(null)} className="focus-room__secondary text-xs">{uiT("Cancel")}</button>
          </form>}
        </li>
      })}</ol></section>}
    {playlistVisible > 0 && <section className="grid gap-2"><h3 className="m-0 text-sm font-semibold">{uiT("Playlist videos")} ({playlist.ids.length})</h3><ol aria-label={uiT("Playlist videos")} className="grid max-h-[35dvh] gap-2 overflow-y-auto p-0">{playlist.ids.map((id, index) => <li key={`${id}:${index}`}><button type="button" disabled={busy || !editable} aria-current={index === playlist.index ? 'true' : undefined} onClick={() => save({ ...state, playlist_index: index, position: 0, playing: true })} className="flex w-full items-center gap-3 rounded-xl border border-soft p-2 text-start aria-current:border-[var(--primary)] aria-current:bg-[var(--theme-tint)]"><WatchThumbnail id={id}/><span className="min-w-0 break-words text-xs">{index+1}. {(index === playlist.index && playlist.title) || titles['videos:'+id] || uiT("Video") + " " + (index+1)}</span></button></li>)}</ol></section>}
    {!items.length && <p className="text-sm text-muted">{uiT("Add a lesson or video to watch while you study.")}</p>}
    {editable && <form onSubmit={add} className="grid gap-2"><label className="grid gap-2 text-xs font-semibold">YouTube {premium ? uiT("videos or playlist") : uiT("video")}<textarea value={links} onChange={(event) => setLinks(event.target.value)} rows={premium ? 3 : 2} placeholder={premium ? uiT("One link per line") : uiT("Paste one video link")} className="min-w-0 resize-none rounded-xl border border-soft bg-[var(--theme-surface)] p-3 text-xs font-normal" /></label><button type="submit" disabled={busy || !links.trim()} className="focus-room__primary justify-self-end">{busy ? uiT("Updating…") : !premium && items.length ? uiT("Replace video") : uiT("Add to Watch")}</button></form>}
    {!premium && editable && <UpgradeButton feature="Watch playlists and video queues" featureUnavailable />}
    {!editable && <p className="m-0 text-xs text-muted">{uiT("The room owner chooses the videos.")}</p>}
    <p role="status" className="min-h-5 text-xs text-[var(--theme-danger)]">{error}</p>
  </div></SidePanel>
}
