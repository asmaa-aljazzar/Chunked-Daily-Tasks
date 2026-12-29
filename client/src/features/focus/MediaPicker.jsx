import { useSelector } from 'react-redux'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useUpgrade } from '../billing/UpgradeContext'
import { premiumHintLabel } from '../billing/premiumPresentation'
import { useI18n } from '../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import SidePanel from '../../components/ui/SidePanel'
import Icon from '../../components/ui/Icon'
import { deviceMedia, fileAccept, linkedMedia, validateLinkedMedia } from './focusMediaSources'
import { backgroundPresets } from './focusMediaPresets'

function Thumbnail({ media }) {


  const preview = useRef(null)
  useEffect(() => {
    const node = preview.current
    if (!node) return
    const url = media.file ? URL.createObjectURL(media.file) : media.url
    node.src = url || ''
    return () => { if (media.file && url) URL.revokeObjectURL(url) }
  }, [media.file, media.url])
  return media.type === 'color' || !media.url && !media.file ? <div className="grid h-full place-items-center bg-[var(--theme-tint)]" style={media.color ? { background: media.color } : undefined}><Icon name="image" size={26} /></div>
    : media.type === 'video' ? <video ref={preview} className="h-full w-full object-cover" muted playsInline preload="metadata" />
      : <img ref={preview} className="h-full w-full object-cover" alt="" />
}

export default function MediaPicker({ premium, selection, tracks, catalogStatus, retryCatalog, initialCategory, onSelect, onClose, playingLayers, onToggleLayer, layerError }) {
  const { t } = useI18n()
  const userId = useSelector((state) => state.auth.user?.id)
  const draftKey = modalDraftKey(userId, 'media-picker')
  const upgrade = useUpgrade()
  const [category, setCategory] = useState(initialCategory)
  const [gallery, setGallery] = useState(false)
  const [kind, setKind] = useModalDraft(draftKey, 'kind', null)
  const [value, setValue] = useModalDraft(draftKey, 'link', '')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const file = useRef(null)
  const current = selection[category]

  async function useLink(event) {
    event.preventDefault(); setError(''); setChecking(true)
    try {
      const media = linkedMedia(value, category, kind)
      await validateLinkedMedia(media)
      await onSelect(category, { ...media, autoplay: category === 'sound' })
      setValue('')
    } catch (failure) { setError(failure.message) }
    finally { setChecking(false) }
  }
  function useFile(event) {
    const item = event.target.files?.[0]; event.target.value = ''
    if (!premium || !item) return
    try { onSelect(category, { ...deviceMedia(item, category), autoplay: category === 'sound' }); setError('') }
    catch (failure) { setError(failure.message) }
  }
  const sounds = tracks.filter((item) => item.type === 'audio' && item.category !== 'music')
  const music = tracks.filter((item) => item.category === 'music')
  const uploadFeature = category === 'background' ? 'Personal background uploads' : 'Personal audio uploads'
  const uploadButton = <button type="button" onClick={() => premium ? file.current?.click() : upgrade(t(uploadFeature))} className="flex w-full items-center gap-3 rounded-xl border border-dashed border-[var(--theme-control-border)] bg-[var(--theme-tint)] p-3 text-start text-sm"><Icon name="image" size={20} /><span className="flex-1">{premium ? t('From your device') : premiumHintLabel(uploadFeature, t)}</span>{premium ? <Icon name="plus" size={16} /> : <Icon name="crown" size={17} />}</button>
  return <><SidePanel title={t("Background & sound")} onClose={onClose}>
    <input ref={file} hidden type="file" accept={fileAccept[category]} onChange={useFile} disabled={!premium} />
    <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[var(--theme-tint)] p-1" role="tablist" aria-label="Media settings">
      {['background', 'sound'].map((tab) => <button key={tab} type="button" role="tab" aria-selected={category === tab} onClick={() => { setCategory(tab); setKind(null); setError('') }} className={`min-h-11 rounded-lg text-center text-sm font-semibold ${category === tab ? 'bg-[var(--theme-surface)] text-[var(--primary)] shadow-sm' : 'text-muted'}`}>{tab === 'background' ? 'Background' : 'Sound'}</button>)}
    </div>
    <div className="mt-5 grid gap-5">
      {category === 'background' ? <section className="grid gap-2"><div className="flex items-center justify-between"><h3 className="m-0 text-sm font-semibold">{t("From Chunked")}</h3><button type="button" aria-label="Choose background" onClick={() => setGallery(true)} className="grid size-9 place-items-center rounded-full border border-soft"><Icon name="image" size={18} /></button></div>
        {uploadButton}
        <button type="button" aria-label="Change selected background" onClick={() => setGallery(true)} className="relative h-36 overflow-hidden rounded-xl border border-soft"><Thumbnail media={current} /><span className="absolute bottom-2 left-2 rounded-lg bg-black/60 px-2 py-1 text-xs text-white">{current.label}</span></button>
        <label className="flex items-center justify-between text-sm">{t("Page color")}<input type="color" aria-label={t("Page color")} value={current.color || '#f6f5eb'} onChange={(event) => onSelect('background', { source: 'site', type: 'color', color: event.target.value, label: 'My color' })} /></label>
      </section> : <section><h3 className="mb-3 text-sm font-semibold">{t("Music & ambient sounds")}</h3>
        {!premium && tracks.some((track) => track.premium) && <button type="button" onClick={() => upgrade(t('Premium sounds'))} className="mb-2 inline-flex items-center gap-1.5 rounded-lg border border-soft bg-[var(--theme-tint)] px-2.5 py-2 text-xs font-semibold text-[var(--primary)]"><Icon name="crown" size={14} />{premiumHintLabel('Premium sounds', t)}</button>}
        {catalogStatus === 'loading' && <p role="status" className="text-xs text-muted">Loading sounds…</p>}
        {catalogStatus === 'error' && <button type="button" onClick={retryCatalog}>Retry sounds</button>}
        <div className="grid max-h-88 grid-cols-4 gap-2 overflow-y-auto p-1">{sounds.map((sound, index) => <button type="button" key={sound.id} aria-pressed={playingLayers.includes(sound.id)} title={sound.label} onClick={() => sound.premium && !premium ? upgrade('Premium sounds') : onToggleLayer(sound.id)} className={`flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-center ${playingLayers.includes(sound.id) ? 'border-[var(--primary)] bg-[var(--theme-tint-strong)]' : 'border-soft bg-[var(--theme-tint)]'}`}><span className="text-2xl" aria-hidden="true">{sound.premium && !premium ? '♛' : ['🌧️', '🌲', '🔥', '🌊', '🎵', '☕', '🌬️', '🌙'][index % 8]}</span><span className="line-clamp-2 text-[10px]">{sound.label}</span>{sound.premium && !premium && <span className="text-[9px] font-semibold text-[var(--primary)]">{t('Premium')}</span>}</button>)}</div>
        {music.length > 0 && <div className="mt-4 grid gap-2"><h4 className="m-0 text-sm font-semibold">Lo-fi music</h4>{music.map((item) => <button key={item.id} type="button" aria-pressed={current.id === item.id} onClick={() => onSelect('sound', { ...item, autoplay: true })} className="flex w-full items-center gap-2 rounded-xl border border-soft p-3 text-start text-xs aria-pressed:bg-[var(--theme-tint-strong)]"><Icon name="music" size={16} /><span className="min-w-0 flex-1 truncate">{item.label}</span>{item.premium && !premium && <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-[var(--primary)]"><Icon name="crown" size={13} />{t('Premium')}</span>}{current.id === item.id && <Icon name="check" size={15} />}</button>)}</div>}
        {tracks.filter((item) => item.type !== 'audio').map((item) => <button key={item.id || item.url} type="button" onClick={() => onSelect('sound', { ...item, autoplay: true })} className="mt-2 flex w-full items-center gap-2 rounded-xl border border-soft p-3 text-left text-xs"><Icon name="music" size={15} />{item.label}{item.premium && !premium && <span className="ms-auto flex shrink-0 items-center gap-1 text-[10px] font-semibold text-[var(--primary)]"><Icon name="crown" size={13} />{t('Premium')}</span>}</button>)}
      </section>}
      <section><h3 className="mb-2 text-sm font-semibold">{t("Insert link")}</h3><div className="flex flex-wrap gap-2">{(category === 'sound' ? [['youtube', 'YouTube / Spotify']] : [['image', 'Photo'], ['video', 'Video'], ['youtube', 'YouTube · Watch']]).map(([id, label]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => { setKind(id); setError('') }} className="rounded-lg border border-soft px-3 py-2 text-xs aria-pressed:bg-[var(--theme-tint-strong)]">{label}</button>)}</div>
        {kind && <form onSubmit={useLink} className="mt-3 flex min-w-0 items-center gap-1 rounded-xl border border-soft bg-[var(--theme-surface)] p-1"><input type="url" required value={value} aria-label="Media link" placeholder="https://…" onChange={(event) => setValue(event.target.value)} className="min-w-0 flex-1 bg-transparent px-2 py-2 text-xs outline-none" /><button type="submit" disabled={checking} className="shrink-0 rounded-lg bg-[var(--primary)] px-3 py-2 text-xs text-[var(--theme-on-primary)]">{checking ? 'Checking…' : 'Use link'}</button></form>}
      </section>
      {category === 'sound' && <section>{uploadButton}</section>}
      <div className="min-h-8 text-xs text-[var(--theme-danger)]" role="status">{error || layerError}</div>
    </div>
  </SidePanel>
    {gallery && <SidePanel title="Choose background" onClose={() => setGallery(false)}><div className="mt-4 grid grid-cols-2 gap-3"><div className="col-span-2">{uploadButton}</div>{current.source === 'device' && <button type="button" onClick={() => onSelect('background', current)} className="overflow-hidden rounded-xl border border-[var(--primary)] text-start"><span className="block h-28"><Thumbnail media={current} /></span><span className="block px-2 py-2 text-xs">{current.label}</span></button>}{backgroundPresets.map((item) => <button key={item.label} type="button" onClick={() => onSelect('background', item)} className="overflow-hidden rounded-xl border border-soft text-left"><span className="block h-28"><Thumbnail media={item} /></span><span className="block px-2 py-2 text-xs">{item.label}</span></button>)}</div></SidePanel>}
  </>
}
