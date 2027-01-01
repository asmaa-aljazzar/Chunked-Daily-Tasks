import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../../../components/ui/Icon'
import { Lock } from 'lucide-react'
import { useI18n } from '../../locale/useI18n'
import { useDecoration } from '../../decorations/decorationContext'
import UpgradeButton from '../../billing/UpgradeButton'
import api from '../../../api'
import { backgroundScenes, sceneImage } from './studyMedia'
import { cameraDecorationCatalog, decorationSceneImage } from './cameraDecorationScenes.js'
import { cameraPhoto, photoEffectPattern } from './cameraPhoto.js'

function SavedThumbnail({ id, allowed }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    if (!allowed) return
    const request = new AbortController()
    let url
    api.get('/api/camera-backgrounds/' + id, { responseType: 'blob', signal: request.signal }).then(({ data }) => {
      if (!request.signal.aborted) { url = URL.createObjectURL(data); setSrc(url) }
    }).catch(() => {})
    return () => { request.abort(); if (url) URL.revokeObjectURL(url); setSrc('') }
  }, [id, allowed])
  return allowed && src ? <img src={src} alt="" draggable={false} /> : allowed ? <Icon name="image" size={22}/> : <Lock size={22}/>
}
function Card({ name, value, effect, locked, disabled, onChoose, children, onDelete, credit }) {
  const { t } = useI18n()
  return <div className="camera-background-card">
    <button type="button" className="camera-background-card__choose" aria-pressed={!locked && effect === value} aria-label={name + (locked ? ', ' + t('Locked') : '')} title={name} disabled={disabled && !locked} onClick={onChoose}>
      <span className="camera-background-card__art">{children}{locked && <span className="camera-background-card__lock"><Lock size={14}/></span>}{!locked && effect===value && <span className="camera-background-card__selected"><Icon name="check" size={14}/></span>}</span>
      <span className="camera-background-card__name">{name}</span>
    </button>
    {credit && <a className="camera-background-card__credit" href={credit.source_url} target="_blank" rel="noreferrer" title={credit.photographer || name}>{credit.photographer || t("Source")}</a>}
    {onDelete && <button type="button" className="camera-background-card__remove" title={t('Delete background')} aria-label={t('Delete background') + ': ' + name} onClick={onDelete}><Icon name="trash" size={14}/></button>}
  </div>
}
function PhotoSearchPane({ effect, disabled, busy, onChoose, active }) {
  const { t } = useI18n()
  const [query,setQuery] = useState('')
  const [results,setResults] = useState([])
  const [page,setPage] = useState(1)
  const [searched,setSearched] = useState('')
  const [hasMore,setHasMore] = useState(false)
  const [loading,setLoading] = useState(false)
  const [error,setError] = useState('')
  const [selected,setSelected] = useState(null)
  const request = useRef(null)
  const started = useRef(false)
  async function search(nextQuery, nextPage = 1) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setLoading(true); setError('')
    if (nextPage === 1) { setResults([]); setHasMore(false) }
    try {
      const {data} = await api.get('/api/camera-photos', { params:{query:nextQuery,page:nextPage}, signal:controller.signal })
      if (controller.signal.aborted) return
      const photos = (data.photos ?? []).map(cameraPhoto).filter(Boolean)
      setResults(before => nextPage === 1 ? photos : [...new Map([...before,...photos].map(photo=>[photo.id,photo])).values()])
      setSearched(nextQuery); setPage(nextPage); setHasMore(Boolean(data.has_more))
      started.current=true
    } catch (failure) {
      if (!controller.signal.aborted) {setError(failure.response?.status===429 ? 'Photo search is busy. Try again in a moment.' : 'Could not load free photos. Try again.');setSearched(nextQuery);started.current=true}
    } finally { if(!controller.signal.aborted) {setLoading(false);request.current=null} }
  }
  useEffect(() => {
    if (!active) {setLoading(false);return}
    if(!started.current && !request.current) search('',1)
    return () => { request.current?.abort(); request.current = null }
  },[active])
  useEffect(() => {
    if (!photoEffectPattern.test(effect)) {setSelected(null);return}
    const match=results.find(photo=>photo.effect===effect)
    if(match){setSelected(match);return}
    const controller=new AbortController()
    api.get('/api/camera-photos/'+effect.slice(6),{signal:controller.signal}).then(({data})=>{if(!controller.signal.aborted)setSelected(cameraPhoto(data))}).catch(()=>{})
    return ()=>controller.abort()
  },[effect,results])
  if(!active) return null
  return <>
    <form className="camera-photo-search" onSubmit={event=>{event.preventDefault();search(query.trim(),1)}}>
      <input type="search" value={query} maxLength={80} placeholder={t('Search free photos')} aria-label={t('Search free photos')} onChange={event=>setQuery(event.target.value)}/>
      <button type="submit" aria-label={t('Search')} title={t('Search')} disabled={loading}><Icon name="search" size={17}/></button>
    </form>
    <div className="camera-background-gallery__scroll" tabIndex={0} aria-label={t('Free photo results')}>
      <div className="camera-background-gallery__grid">
        <Card name={t('Original')} value="none" effect={effect} disabled={busy} onChoose={()=>onChoose('none')}><Icon name="camera" size={24}/></Card>
        <Card name={t('Blur')} value="blur" effect={effect} disabled={disabled} onChoose={()=>onChoose('blur')}><span className="camera-background-card__blur"/></Card>
        {results.map(photo=><Card key={photo.id} name={photo.title || t('Photo')} value={photo.effect} effect={effect} disabled={disabled} onChoose={()=>onChoose(photo.effect)} credit={photo}><img src={photo.thumbnail} alt="" draggable={false} loading="lazy" referrerPolicy="no-referrer"/></Card>)}
      </div>
      {loading && <p role="status" className="camera-background-hint">{t('Finding free photos…')}</p>}
      {error && <div role="alert" className="camera-background-hint">{t(error)} <button type="button" className="underline" onClick={()=>search(searched,1)}>{t('Retry')}</button></div>}
      {!loading && !error && results.length===0 && <p className="camera-background-hint">{t('No matching free photos. Try another search.')}</p>}
      {hasMore && <button type="button" className="camera-photo-more" disabled={loading} onClick={()=>search(searched,page+1)}>{t('More photos')}</button>}
    </div>
    {disabled && !busy && <p className="camera-background-hint">{t('Turn on your camera to apply a background.')}</p>}
    <div className="camera-photo-attribution"><a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer">Wikimedia Commons</a><span> · {t('Public domain / CC0')}</span>
      {selected && <a href={selected.source_url} target="_blank" rel="noreferrer" title={selected.title}>{selected.photographer || selected.title} · {t('Source')}</a>}
    </div>
  </>
}
export default function CameraBackgroundGallery({ effect, mode, onMode, onChoose, custom, customAllowed, imageUploadsReady, disabled, busy, onUpload, onRemove, uploadInput }) {
  const { t } = useI18n()
  const context = useDecoration()
  const [locked, setLocked] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)
  const catalog = useMemo(() => cameraDecorationCatalog(context?.state), [context?.state])
  const prepared = useMemo(() => backgroundScenes.map(item => ({ ...item, src: sceneImage(item.id, 240) })), [])
  const decorations = useMemo(() => mode === 'chunked' ? catalog.map(item => ({ ...item, src: decorationSceneImage(item, 240) })) : [], [catalog, mode])
  function choose(value, item = null) {
    if (item && !item.unlocked) { setLocked(item); return }
    setLocked(null); onChoose(value)
  }
  const uploadTile = () => <div className="camera-background-card">
            <button type="button" className="camera-background-card__choose" disabled={customAllowed && (disabled || !imageUploadsReady)} onClick={() => customAllowed ? uploadInput.current?.click() : setLocked({effect:'custom',tier:'premium',name:'Custom camera backgrounds'})}>
              <span className="camera-background-card__art camera-background-card__upload">{customAllowed ? <Icon name="plus" size={22}/> : <Lock size={22}/>}</span>
              <span className="camera-background-card__name">{t('Upload background')}</span>
            </button>
          </div>
  const lockedItem = locked && (locked.effect === 'custom' ? locked : catalog.find(x => x.effect === locked.effect && !x.unlocked))
  return <section className="camera-background-gallery" aria-label={t('Camera backgrounds')}>
    <div className="camera-background-modes" role="group" aria-label={t('Background')}>
      <button type="button" aria-pressed={mode==='photos'} disabled={busy} onClick={() => {setLocked(null);onMode('photos')}}>{t('Free photos')}</button>
      <button type="button" aria-pressed={mode==='chunked'} disabled={busy} onClick={() => onMode('chunked')}>{t('Chunked backgrounds')}</button>
    </div>
    <PhotoSearchPane effect={effect} disabled={disabled} busy={busy} active={mode==='photos'} onChoose={onChoose}/>
    {mode === 'chunked' && <>
      <div className="camera-background-gallery__scroll" tabIndex={0} aria-label={t('Background gallery')}>
        <div className="camera-background-gallery__grid">
          {uploadTile()}
          {custom.map((item,index) => <Card key={item.id} name={t('My background') + ' ' + (index+1)} value={'custom:'+item.id} effect={effect} locked={!customAllowed} disabled={disabled} onChoose={() => customAllowed ? choose('custom:'+item.id) : setLocked({effect:'custom',tier:'premium',name:'Custom camera backgrounds'})} onDelete={busy ? null : () => setPendingDelete(item.id)}><SavedThumbnail id={item.id} allowed={customAllowed}/></Card>)}


          {prepared.map(item => <Card key={item.id} name={t(item.name)} value={item.id} effect={effect} disabled={disabled} onChoose={() => choose(item.id)}><img src={item.src} alt="" draggable={false}/></Card>)}
          {decorations.map(item => <Card key={item.effect} name={t(item.name)} value={item.effect} effect={effect} locked={!item.unlocked} disabled={disabled} onChoose={() => choose(item.effect,item)}><img src={item.src} alt="" draggable={false}/></Card>)}
          {uploadTile()}
        </div>
      </div>
      <input ref={uploadInput} type="file" accept="image/png,image/jpeg,image/webp" disabled={!customAllowed || disabled || !imageUploadsReady} onChange={onUpload} hidden/>
      {pendingDelete && <div className="camera-background-confirm"><span>{t('Delete background')}?</span><button type="button" disabled={busy} onClick={async () => { if (await onRemove(pendingDelete)) setPendingDelete(null) }}>{t('Delete')}</button><button type="button" onClick={() => setPendingDelete(null)}>{t('Cancel')}</button></div>}
      {lockedItem && <div className="camera-background-lock-info"><Lock size={15}/><span>{t(lockedItem.name)} · {t(lockedItem.tier==='individual' ? 'Individual purchase' : 'Premium')}</span>{lockedItem.tier==='individual' ? <small>{t('Unlock this collection in Special Collections.')}</small> : <UpgradeButton feature={lockedItem.effect==='custom' ? 'Custom camera backgrounds' : 'Premium decoration collections'} featureUnavailable/>}</div>}
      {disabled && !busy && <p className="camera-background-hint">{t('Turn on your camera to apply a background.')}</p>}
    </>}
  </section>
}
