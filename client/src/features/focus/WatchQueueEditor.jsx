import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import { reorderWatchQueue } from './watchQueueOrder'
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

export default function WatchQueueEditor({ state, premium, editable = true, onChange, onClose, title = 'Watch videos', playlist, sharedQueue = false, personalQueue = null, allowGuestVideos = false, onGuestPermissionChange, onAppend, maxVideos = premium ? 50 : 1 }) {
  const {t:uiT} = useUiI18n()

  const upgrade = useUpgrade()
  const userId = useSelector((state) => state.auth.user?.id)
  const [links, setLinks] = useModalDraft(modalDraftKey(userId, 'watch-links'), title, '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [titles, setTitles] = useState({})
  const [renaming, setRenaming] = useState(null)
  const [titleDraft, setTitleDraft] = useState('')
  const [playlistData,setPlaylistData] = useState(null)
  const [playlistLoading,setPlaylistLoading] = useState(false)
  const [playlistError,setPlaylistError] = useState(false)
  const playlistRequest = useRef(null)
  const [drag,setDrag] = useState(null)
  const dragRef = useRef(null)
  const items = state?.items || []
  const autoAdvance = state?.auto_advance !== false
  const canAppend = sharedQueue && !editable && allowGuestVideos && Boolean(onAppend)
  const queueFull = items.length >= maxVideos
  function itemIdentity(url) {
    try {
      const parsed = new URL(url)
      const list = parsed.searchParams.get('list')
      return list ? ['playlists', list] : ['videos', parsed.pathname.split('/').at(-1)]
    } catch { return ['', ''] }
  }
  const [selectedKind,selectedId] = itemIdentity(items[state?.index || 0]?.url)
  const selectedPlaylistId = selectedKind === 'playlists' ? selectedId : ''
  async function fetchPlaylist(id, token = null, signal) {
    setPlaylistLoading(true);setPlaylistError(false)
    try {
      const {data} = await api.get('/api/focus-streaming/youtube/playlist',{params:{id,...(token?{page_token:token}:{})},signal,timeout:15000})
      if(signal?.aborted) return
      setPlaylistData(previous => ({id,entries:token && previous?.id===id?[...previous.entries,...data.entries]:data.entries,total:data.total,next:data.next_page_token}))
    } catch { if(!signal?.aborted)setPlaylistError(true) }
    finally { if(!signal?.aborted)setPlaylistLoading(false) }
  }
  useEffect(()=>{
    playlistRequest.current?.abort()
    setPlaylistData(null);setPlaylistError(false);setPlaylistLoading(false)
    if (!selectedPlaylistId) return
    const controller = new AbortController()
    playlistRequest.current = controller
    fetchPlaylist(selectedPlaylistId,null,controller.signal)
    return ()=>{controller.abort();playlistRequest.current?.abort()}
  },[selectedPlaylistId])
  function morePlaylist() {
    if(!playlistData?.next || playlistLoading)return
    playlistRequest.current?.abort()
    const controller = new AbortController()
    playlistRequest.current = controller
    fetchPlaylist(selectedPlaylistId,playlistData.next,controller.signal)
  }
  function moveQueue(from,to) {
    const next=reorderWatchQueue(state,from,to)
    if(next!==state){setRenaming(null);save(next)}
  }
  function queueDropTarget(event) {
    const list=event.currentTarget.closest('ol')
    const box=list?.getBoundingClientRect()
    if(box && event.clientY<box.top+24)list.scrollTop-=12
    if(box && event.clientY>box.bottom-24)list.scrollTop+=12
    const card=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-watch-queue-index]')
    return card&&list?.contains(card)?Number(card.dataset.watchQueueIndex):dragRef.current?.over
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
    const videoId = kind === 'playlists' ? (playlist.currentId || playlist.ids?.[playlist.index]) : id
    if (videoId) setTitles(previous => previous['videos:'+videoId] === playlist.title ? previous : {...previous,['videos:'+videoId]:playlist.title})
  }, [playlist?.title,playlist?.url,playlist?.index,playlist?.ids,playlist?.currentId])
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
    if (!premium && (urls.length > 1 || urls.some((url) => /[?&]list=/.test(url)))) {
      if (canAppend) setError(uiT("This room only supports single videos."))
      else upgrade('Watch playlists and video queues')
      return
    }
    let incoming
    try { incoming = urls.map(url => linkedMedia(url,'sound')).map(item => { if(item.type !== 'youtube') throw new Error('Use a YouTube video or playlist link.'); return {url:item.url,label:item.label} }) }
    catch(failure) { setError(failure.message); return }
    if (canAppend) {
      if (queueFull || items.length + incoming.length > maxVideos) { setError(uiT("The room video queue is full.")); return }
      setBusy(true); setError('')
      Promise.resolve(onAppend(incoming)).then(() => setLinks('')).catch(failure => setError(failure.message || uiT("Could not update Watch."))).finally(() => setBusy(false))
      return
    }
    const next = premium ? [...items, ...incoming] : incoming
    save({ ...state, items: next, enabled: true, index: premium && items.length ? state.index : 0, playlist_index: premium && items.length ? (state.playlist_index || 0) : 0, position: premium && items.length ? state.position : 0, playing: premium && items.length ? !!state.playing : autoAdvance }, true)
  }
  return <SidePanel title={title} busy={busy} onClose={onClose}><div className="watch-queue-editor mt-1 grid gap-3">
    {sharedQueue && <p className="m-0 text-xs text-muted">{uiT(editable ? "Videos in this queue are shared with everyone in the room." : "Follow the host's shared videos here.")}</p>}
    {sharedQueue && editable && onGuestPermissionChange && <div className="flex items-center justify-between gap-3 rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2">
      <div className="min-w-0"><p className="m-0 text-xs font-semibold">{uiT("Allow guests to add videos")}</p><p className="m-0 mt-1 text-[11px] text-muted">{uiT("Only you control playback and queue order.")}</p></div>
      <button type="button" role="switch" aria-checked={allowGuestVideos} aria-label={uiT("Allow guests to add videos")} disabled={busy} className={`relative flex h-7 w-12 shrink-0 items-center rounded-full border border-soft p-1 transition-colors ${allowGuestVideos?'justify-end bg-[var(--primary)]':'justify-start bg-[var(--theme-track)]'}`} onClick={async()=>{setBusy(true);setError('');try{await onGuestPermissionChange(!allowGuestVideos)}catch(failure){setError(failure.message)}finally{setBusy(false)}}}><span aria-hidden="true" className="size-5 rounded-full bg-white shadow-sm"/></button>
    </div>}
    {(editable || canAppend) && <form onSubmit={add} className="watch-queue-add"><label htmlFor="watch-queue-links" className="text-xs font-semibold">YouTube {premium ? uiT("videos or playlist") : uiT("video")}</label><div className="watch-queue-add-row"><textarea id="watch-queue-links" value={links} onChange={(event) => setLinks(event.target.value)} rows={2} placeholder={premium ? uiT("One link per line") : uiT("Paste one video link")} className="min-w-0 resize-none rounded-xl border border-soft bg-[var(--theme-surface)] p-3 text-xs font-normal" /><button type="submit" disabled={busy || !links.trim() || (canAppend && queueFull)} className="focus-room__primary justify-self-end text-xs px-3 py-2">{busy ? uiT("Updating…") : canAppend ? uiT("Add to queue") : !premium && items.length ? uiT("Replace video") : uiT("Add to Watch")}</button></div></form>}
    {editable && <div className="flex flex-wrap items-center justify-between gap-1 text-xs"><span className="font-semibold">{uiT("Video playback")}</span><div className="flex rounded-full border border-soft bg-[var(--theme-surface)] p-0.5"><button type="button" aria-pressed={autoAdvance} disabled={busy} onClick={()=>save({...state,items,auto_advance:true})} className={`rounded-full px-2.5 py-1 ${autoAdvance?'bg-[var(--primary)] text-[var(--theme-on-primary)]':''}`}>{uiT("Automatic")}</button><button type="button" aria-pressed={!autoAdvance} disabled={busy} onClick={()=>save({...state,items,auto_advance:false})} className={`rounded-full px-2.5 py-1 ${!autoAdvance?'bg-[var(--primary)] text-[var(--theme-on-primary)]':''}`}>{uiT("Manual")}</button></div></div>}
    {editable && personalQueue?.items?.length>0 && !items.length && <button type="button" className="watch-queue-share" disabled={busy} onClick={()=>save({...personalQueue,enabled:true,playing:personalQueue.auto_advance!==false})}><Icon name="play" size={15}/>{uiT("Share my video queue with the room")}</button>}
    {editable && items.length > 0 && state.enabled === false && <button type="button" disabled={busy} onClick={() => save({ ...state, enabled: true, playing: true })} className="focus-room__primary justify-self-start">{uiT("Resume Watch")}</button>}
    {items.length > 0 && <section className="grid gap-2"><h3 className="m-0 text-sm font-semibold">{uiT("Watch queue")} <span className="text-muted">({items.length})</span></h3>
      <ol className="m-0 grid max-h-[45dvh] list-none gap-2 overflow-y-auto p-0">{items.map((item, index) => {
        const [kind,id] = itemIdentity(item.url)
        const isList = kind === 'playlists'
        const active = index === (state?.index || 0)
        return <li key={`${index}:${item.url}`} data-watch-queue-index={index} className={`grid min-w-0 gap-2 rounded-xl border p-2 ${drag?.over===index&&drag.from!==index?"ring-2 ring-[var(--primary)]":""} ${drag?.from===index?"opacity-60":""} ${active ? 'border-[var(--primary)] bg-[var(--theme-tint)]' : 'border-soft bg-[var(--theme-surface)]'}`}>
          <div className="flex min-w-0 items-center gap-2">
            {editable && items.length>1 && <button type="button" disabled={busy} aria-label={uiT("Reorder {value1}",{value1:itemTitle(item)})} title={uiT("Drag to reorder or use the arrow keys")} className="grid size-8 shrink-0 touch-none place-items-center rounded-lg text-muted cursor-grab hover:bg-[var(--theme-tint)]"
              onPointerDown={event=>{if(!event.isPrimary||event.button!==0)return;event.currentTarget.setPointerCapture(event.pointerId);dragRef.current={from:index,over:index};setDrag(dragRef.current)}}
              onPointerMove={event=>{if(!dragRef.current||!event.currentTarget.hasPointerCapture(event.pointerId))return;dragRef.current={...dragRef.current,over:queueDropTarget(event)};setDrag(dragRef.current)}}
              onPointerUp={event=>{if(!dragRef.current)return;const from=dragRef.current.from,to=queueDropTarget(event);dragRef.current=null;setDrag(null);if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);moveQueue(from,to)}}
              onLostPointerCapture={()=>{dragRef.current=null;setDrag(null)}}
              onKeyDown={event=>{const positions={ArrowUp:index-1,ArrowDown:index+1,Home:0,End:items.length-1};if(Object.hasOwn(positions,event.key)){event.preventDefault();moveQueue(index,positions[event.key])}}}
            ><Icon name="move" size={16}/></button>}
            <button type="button" disabled={busy || !editable} aria-current={active ? 'true' : undefined} onClick={() => save({ ...state, index, playlist_index: 0, position: 0, playing: autoAdvance })} className="flex min-w-0 flex-1 items-center gap-2 text-start">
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
    {selectedPlaylistId && <section className="grid gap-2 rounded-xl border border-soft p-2"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[var(--theme-tint-strong)] px-2 py-0.5 text-[10px] font-semibold">{uiT("Playlist")}</span><h3 className="m-0 min-w-0 break-words text-sm font-semibold">{itemTitle(items[state?.index || 0])}</h3><span className="text-xs text-muted">({playlistData?.total ?? (playlistVisible ? playlist.ids.length : 0)} {uiT("videos")})</span></div>
      {playlistLoading && !playlistData && <p role="status" className="text-xs text-muted">{uiT("Loading playlist")}</p>}
      {playlistError && !playlistVisible && <p role="status" className="text-xs text-muted">{uiT("Playlist entries could not load. Try another public playlist.")}</p>}
      <ol aria-label={uiT("Playlist videos")} className="grid max-h-[35dvh] gap-2 overflow-y-auto p-0">
        {(playlistData?.entries || (playlistVisible?playlist.ids.map((id,position)=>({id,position,available:true,title:titles['videos:'+id]})):[])).map(entry=>{
          const {id,position}=entry
          const actualIndex=playlist?.managed?position:playlistVisible?(playlist.ids[position]===id?position:playlist.ids.indexOf(id)):position
          return <li key={`${id}:${position}`}><button type="button" disabled={busy||!editable||!entry.available||actualIndex<0} aria-current={actualIndex===(playlistVisible?playlist.index:state?.playlist_index||0)?'true':undefined} onClick={()=>save({...state,playlist_index:actualIndex,position:0,playing:autoAdvance})} className="flex w-full items-center gap-3 rounded-xl border border-soft p-2 text-start aria-current:border-[var(--primary)] aria-current:bg-[var(--theme-tint)] disabled:opacity-60"><WatchThumbnail id={id}/><span className="min-w-0 break-words text-xs">{position+1}. {entry.title||titles['videos:'+id]||(playlistVisible&&actualIndex===playlist.index?playlist.title:'')||uiT("Video")+" "+(position+1)}</span></button></li>
        })}
      </ol>{playlistData?.next && <button type="button" disabled={playlistLoading} onClick={morePlaylist} className="focus-room__secondary justify-self-center text-xs">{uiT(playlistLoading?"Loading playlist":"Load more")}</button>}
    </section>}
    {!items.length && <p className="text-sm text-muted">{uiT("Add a lesson or video to watch while you study.")}</p>}

    {!premium && editable && <UpgradeButton feature="Watch playlists and video queues" featureUnavailable />}
    {!editable && <p className="m-0 text-xs text-muted">{uiT(canAppend ? (queueFull ? "The room video queue is full." : "You can add videos. The owner controls playback.") : "The room owner chooses the videos.")}</p>}
    <p role="status" className="min-h-5 text-xs text-[var(--theme-danger)]">{error}</p>
  </div></SidePanel>
}
