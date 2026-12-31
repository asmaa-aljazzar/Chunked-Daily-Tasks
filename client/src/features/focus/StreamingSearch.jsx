import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon'
import api from '../../api'
import { useI18n } from '../locale/useI18n'
import { linkedMedia } from './focusMediaSources'
import { beginSpotifyLogin, disconnectSpotify, searchSpotify, spotifyConfigured, spotifyConnected } from './spotifySearch'

export default function StreamingSearch({userId,onChoose}) {
  const {t}=useI18n()
  const [provider,setProvider]=useState('spotify')
  const [connected,setConnected]=useState(()=>spotifyConnected(userId))
  const [query,setQuery]=useState('')
  const [results,setResults]=useState([])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [searched,setSearched]=useState(false)
  const request=useRef(null)
  useEffect(()=>()=>request.current?.abort(),[])
  function select(next){
    request.current?.abort();setProvider(next);setResults([]);setError('');setSearched(false);setBusy(false)
  }
  async function search(event){
    event.preventDefault();if(!query.trim()||busy)return
    request.current?.abort()
    const controller=new AbortController();request.current=controller
    setBusy(true);setError('');setResults([]);setSearched(true)
    try{
      const list=provider==='spotify'?await searchSpotify(userId,query,controller.signal):
        (await api.get('/api/focus-streaming/youtube',{params:{q:query.trim()},signal:controller.signal,timeout:20000})).data.results
      if(!controller.signal.aborted)setResults(list||[])
    }catch(e){if(!controller.signal.aborted){setError(e.code==='ECONNABORTED'||e.code==='ETIMEDOUT'?t('Music search took too long. Please try again or use a link in Custom.'):e.response?.data?.message||e.message);setConnected(spotifyConnected(userId))}}
    finally{if(!controller.signal.aborted)setBusy(false)}
  }
  async function connect(){
    try{setError('');await beginSpotifyLogin(userId)}catch(e){setError(e.message)}
  }
  return <div className="grid gap-2 rounded-xl border border-soft p-3">
    <div className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--theme-tint)] p-1" role="group" aria-label={t('Streaming provider')}>
      {['spotify','youtube'].map(item=><button key={item} type="button" aria-pressed={provider===item} onClick={()=>select(item)} className="rounded-md px-2 py-2 text-xs font-semibold aria-pressed:bg-[var(--theme-surface)] aria-pressed:text-[var(--primary)]">{item==='spotify'?'Spotify':'YouTube'}</button>)}
    </div>
    {provider==='spotify'&&!connected?<div className="grid gap-2">
      <button type="button" disabled={!spotifyConfigured} onClick={connect} className="rounded-lg bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-55">{t('Connect Spotify')}</button>
      {!spotifyConfigured&&<p className="m-0 text-[11px] text-muted">{t('Spotify catalog search requires a registered developer app with a Premium owner. You can still use Spotify links in Custom.')}</p>}
    </div>:<>
      {provider==='spotify'&&<div className="flex items-center justify-between text-xs"><span className="text-[var(--primary)]">{t('Spotify connected')}</span><button type="button" className="underline text-muted" onClick={()=>{disconnectSpotify(userId);setConnected(false);setResults([]);setSearched(false)}}>{t('Disconnect')}</button></div>}
      <form onSubmit={search} className="flex min-w-0 gap-1 rounded-lg border border-soft bg-[var(--theme-surface)] p-1">
        <input aria-label={t('Search music')} maxLength={100} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Search music')} className="min-w-0 flex-1 bg-transparent px-2 text-xs outline-none"/>
        <button type="submit" disabled={busy||!query.trim()} aria-label={t('Search')} className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--theme-tint)] disabled:opacity-40"><Icon name="search" size={15}/></button>
      </form>
      {busy&&<p role="status" className="m-0 text-xs text-muted">{t('Searching...')}</p>}
      {searched&&!busy&&!error&&!results.length&&<p className="m-0 text-xs text-muted">{t('No matching music')}</p>}
      {results.length>0&&<div className="grid max-h-[13rem] gap-1 overflow-y-auto overscroll-contain" aria-label={t('Search results')}>
        {results.map(item=><div key={item.kind+item.id} className="flex items-center gap-1 rounded-lg border border-soft p-2">
          <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-start" onClick={()=>{try{onChoose({...linkedMedia(item.url,'sound','youtube'),label:item.label,autoplay:true})}catch(e){setError(e.message)}}}>
            <Icon name="music" size={15} className="shrink-0 text-[var(--primary)]"/><span className="min-w-0"><span className="block truncate text-xs font-semibold">{item.label}</span><span className="block truncate text-[10px] text-muted">{item.artist}</span></span>
          </button><a href={item.url} target="_blank" rel="noreferrer" aria-label={t('View source')} className="shrink-0 px-1"><Icon name="link" size={13}/></a>
        </div>)}
      </div>}
    </>}
    {error&&<p role="alert" className="m-0 text-[11px] text-[var(--theme-danger)]">{error}</p>}
  </div>
}
