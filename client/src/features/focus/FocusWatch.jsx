import { useI18n as useUiI18n } from '../locale/useI18n'
import { useEffect, useEffectEvent, useRef } from 'react'
import Icon from '../../components/ui/Icon'
import useEmbeddedPlayer from './useEmbeddedPlayer'
import useWatchPlaylist from './useWatchPlaylist'

export default function FocusWatch(props) {
  const {state}=props
  const source=state?.items?.[state.index || 0] || {type:'youtube',url:null,label:'Watch'}
  const playlistPosition=state?.playlist_index || 0
  let listId=''
  try {listId=new URL(source.url).searchParams.get('list') || ''} catch { /* No selected media. */ }
  const selection=useWatchPlaylist(listId,playlistPosition)
  const entry=selection.item
  const media=listId ? {
    ...source,
    url:entry?.available && /^[A-Za-z0-9_-]{11}$/.test(entry.id) ? `https://www.youtube-nocookie.com/embed/${entry.id}` : null,
    label:entry?.title || source.label,
  } : source
  if(!source.url)return null
  return <WatchPlayer key={`${source.url}:${playlistPosition}:${media.url || ''}`} {...props} source={source} media={media} selection={selection} isPlaylist={Boolean(listId)} />
}

function WatchPlayer({ state, onChange, onQueue, onPlaylist, onEnd, onShare, shared = false, editable = true, source, media, selection, isPlaylist }) {
  const {t:uiT}=useUiI18n()
  const host=useRef(null)
  const handledEnd=useRef(0)
  const syncing=useRef(0)
  const player=useEmbeddedPlayer(media,host,Boolean(media.url))
  const {ready,play,pausePlayback,seek,getPosition,ended}=player
  const updatedAt=state?.updated_at
  const position=state?.position || 0
  const playing=Boolean(state?.playing)
  const autoAdvance=state?.auto_advance !== false
  const playlistTrack=state?.playlist_index || 0
  const count=selection.total || 0
  const entries=selection.entries || []
  const reportedEntries=useRef(null)
  useEffect(()=>{
    const signature=JSON.stringify([source.url,playlistTrack,selection.item?.id,player.title,selection.total])
    if(reportedEntries.current===signature)return
    reportedEntries.current=signature
    onPlaylist?.({url:source.url,managed:isPlaylist,ids:entries.map(entry=>entry.id),currentId:selection.item?.id,index:playlistTrack,title:player.title || selection.item?.title,total:selection.total})
  },[onPlaylist,source.url,playlistTrack,selection.item?.id,player.title,selection.total,isPlaylist,entries])
  const expectedPosition=()=>position+(shared && playing && updatedAt?Math.max(0,(Date.now()-updatedAt)/1000):0)
  const synchronize=useEffectEvent(()=>{
    if(!ready)return
    syncing.current=Date.now()+1500
    const target=expectedPosition()
    if(Math.abs(getPosition()-target)>2)seek(target)
    if(playing)play();else pausePlayback()
  })
  useEffect(()=>{synchronize()},[ready,updatedAt,position,playing,media.url])
  const reconcile=useEffectEvent(()=>{
    if(!ready || Date.now()<syncing.current)return
    const expected=expectedPosition(), actual=getPosition()
    const differs=Math.abs(actual-expected)>4 || player.playing!==playing
    if(!differs)return
    if(editable){
      syncing.current=Date.now()+1500
      onChange({...state,position:actual,playing:player.playing,playlist_index:isPlaylist?playlistTrack:0})
    }else{
      if(Math.abs(actual-expected)>4)seek(expected)
      if(playing)play();else pausePlayback()
    }
  })
  useEffect(()=>{if(!shared)return;const tick=setInterval(reconcile,2000);return()=>clearInterval(tick)},[shared])
  useEffect(()=>{
    if(!ended||!editable||handledEnd.current===ended)return
    handledEnd.current=ended
    if(isPlaylist && playlistTrack<count-1){
      onChange({...state,playlist_index:playlistTrack+1,position:0,playing:autoAdvance})
      return
    }
    const index=(state.index||0)+1
    onChange(index<state.items.length?{...state,index,playlist_index:0,position:0,playing:autoAdvance}:{...state,position:0,playing:false})
  },[ended,editable,state,playlistTrack,count,autoAdvance,isPlaylist,onChange])
  function canSkip(direction){
    if(!editable)return false
    if(isPlaylist && playlistTrack+direction>=0 && playlistTrack+direction<count)return true
    const next=(state.index||0)+direction
    return next>=0&&next<state.items.length
  }
  function skip(direction){
    if(isPlaylist && playlistTrack+direction>=0 && playlistTrack+direction<count)return onChange({...state,playlist_index:playlistTrack+direction,position:0,playing:autoAdvance})
    const index=(state.index||0)+direction
    if(index>=0&&index<state.items.length)onChange({...state,index,playlist_index:0,position:0,playing:autoAdvance})
  }
  const error=selection.status==='error'?'Playlist entries could not load. Try another public playlist.':(isPlaylist&&selection.status==='ready'&&!media.url)?'This playlist video is unavailable. Choose another video.':player.unavailable?'This video cannot be embedded. Choose another video.':null
  const loading=isPlaylist&&selection.status==='loading'
  return <section className="focus-watch" aria-label={shared?uiT("Watch together"):uiT("Watch")}>
    <div className="focus-watch__controls">
      <span className="min-w-0 flex-1 truncate text-xs font-semibold">{shared?uiT("Watch together"):uiT("My videos (only me)")} · {player.title||media.label}{isPlaylist&&count>0?` (${playlistTrack+1}/${count})`:''}</span>
      <button type="button" aria-label={uiT("Previous video")} disabled={!canSkip(-1)} className="focus-room__secondary focus-room__icon" onClick={()=>skip(-1)}><Icon name="left" size={16}/></button>
      <button type="button" aria-label={uiT(player.playing?"Pause video":"Play video")} disabled={!ready} className="focus-room__secondary focus-room__icon" onClick={()=>editable?onChange({...state,playing:!player.playing,position:getPosition()}):play()}><Icon name={player.playing?'pause':'play'} size={17}/></button>
      <button type="button" aria-label={uiT("Next video")} disabled={!canSkip(1)} className="focus-room__secondary focus-room__icon" onClick={()=>skip(1)}><Icon name="right" size={16}/></button>
      <button type="button" className="focus-room__secondary text-xs" onClick={onQueue}>{uiT("Videos")}{state.items.length>1?` (${state.items.length})`:''}</button>
      {onShare&&<button type="button" className="focus-room__secondary text-xs" onClick={onShare}>{uiT("Watch together")}</button>}
      {onEnd&&<button type="button" onClick={onEnd} className="focus-room__secondary focus-room__icon" aria-label={shared&&editable?uiT("End Watch together"):uiT("End Watch")} title={shared&&editable?uiT("End Watch together"):uiT("End Watch")}><Icon name="close" size={17}/></button>}
    </div>
    <div className="focus-watch__screen aspect-video w-full"><div ref={host} className="absolute inset-0"/>{(loading||error)&&<div className="absolute inset-0 grid place-content-center gap-3 p-6 text-center text-white bg-black/80" role={error?'alert':'status'}><Icon name={error?"info":"music"} size={22}/><p className="m-0 text-sm">{uiT(loading?"Loading playlist":error)}</p>{error&&<div className="flex flex-wrap justify-center gap-2">{selection.status==='error'&&<button type="button" className="focus-room__secondary" onClick={selection.retry}>{uiT("Retry")}</button>}{canSkip(1)&&<button type="button" className="focus-room__secondary" onClick={()=>skip(1)}>{uiT("Next video")}</button>}<button type="button" className="focus-room__secondary" onClick={onQueue}>{uiT("Videos")}</button></div>}</div>}</div>
  </section>
}
