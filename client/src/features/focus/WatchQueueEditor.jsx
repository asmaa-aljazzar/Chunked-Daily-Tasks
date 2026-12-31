import { useI18n as useUiI18n } from '../locale/useI18n'
import { useState } from 'react'
import SidePanel from '../../components/ui/SidePanel'
import Icon from '../../components/ui/Icon'
import UpgradeButton from '../billing/UpgradeButton'
import { useUpgrade } from '../billing/UpgradeContext'
import { modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { useSelector } from 'react-redux'

export default function WatchQueueEditor({ state, premium, editable = true, onChange, onClose, title = 'Watch videos', playlist }) {
  const {t:uiT} = useUiI18n()

  const upgrade = useUpgrade()
  const userId = useSelector((state) => state.auth.user?.id)
  const [links, setLinks] = useModalDraft(modalDraftKey(userId, 'watch-links'), title, '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const items = state?.items || []
  const playlistVisible = playlist?.ids?.length && playlist.url === items[state?.index || 0]?.url
  async function save(next) {
    setBusy(true); setError('')
    try { await onChange(next); setLinks('') }
    catch (failure) { setError(failure.response?.data?.message || failure.message || 'Could not update Watch.') }
    finally { setBusy(false) }
  }
  function add(event) {
    event.preventDefault()
    const urls = links.trim().split(/\s+/).filter(Boolean)
    if (!urls.length) return
    if (!premium && (urls.length > 1 || urls.some((url) => /[?&]list=/.test(url)))) { upgrade('Watch playlists and video queues'); return }
    const next = premium ? [...items, ...urls.map((url) => ({ url }))] : urls.map((url) => ({ url }))
    save({ ...state, items: next, enabled: true, index: premium && items.length ? state.index : 0, position: 0, playing: true })
  }
  return <SidePanel title={title} busy={busy} onClose={onClose}><div className="mt-4 grid gap-4">
    {editable && items.length > 0 && state.enabled === false && <button type="button" disabled={busy} onClick={() => save({ ...state, enabled: true, playing: true })} className="focus-room__primary justify-self-start">{uiT("Resume Watch")}</button>}
    {playlistVisible > 0 && <section><h3 className="mb-2 text-xs font-semibold">{uiT("Playlist ·") + " "}{playlist.ids.length}{" " + uiT("videos")}</h3><ol aria-label={uiT("Playlist videos")} className="grid max-h-[50dvh] gap-2 overflow-y-auto overscroll-contain p-0">{playlist.ids.map((id, index) => <li key={`${id}:${index}`}><button type="button" disabled={busy || !editable} aria-current={index === playlist.index ? 'true' : undefined} onClick={() => save({ ...state, playlist_index: index, position: 0, playing: true })} className="flex w-full items-center gap-3 rounded-xl border border-soft p-2 text-start aria-current:border-[var(--primary)] aria-current:bg-[var(--theme-tint)]"><img src={`https://i.ytimg.com/vi/${id}/default.jpg`} alt="" loading="lazy" className="h-12 w-20 rounded-lg object-cover" /><span className="min-w-0 text-xs">{uiT("Video") + " "}{index + 1}<span className="block truncate text-[10px] text-muted">{id}</span></span></button></li>)}</ol></section>}
    <ol className="m-0 grid max-h-72 list-none gap-2 overflow-y-auto p-0">{items.map((item, index) => <li key={`${index}:${item.url}`} className={`flex min-w-0 items-center gap-2 rounded-xl border p-2 ${index === state.index ? 'border-[var(--primary)] bg-[var(--theme-tint)]' : 'border-soft'}`}>
      <button type="button" disabled={busy || !editable} onClick={() => save({ ...state, index, position: 0, playing: true })} className="min-w-0 flex-1 text-start"><span className="block truncate text-xs font-semibold">{index + 1}. {item.label || uiT("YouTube video")}</span><span className="block truncate text-[10px] text-muted">{item.url}</span></button>
      {editable && <button type="button" disabled={busy} aria-label={uiT("Remove video {value1}", {value1: index + 1})} onClick={() => save({ ...state, items: items.filter((_, at) => at !== index), index: 0, position: 0 })} className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-[var(--theme-tint)]"><Icon name="close" size={15} /></button>}
    </li>)}</ol>
    {!items.length && <p className="text-sm text-muted">{uiT("Add a lesson or video to watch while you study.")}</p>}
    {editable && <form onSubmit={add} className="grid gap-2"><label className="grid gap-2 text-xs font-semibold">YouTube {premium ? uiT("videos or playlist") : uiT("video")}<textarea value={links} onChange={(event) => setLinks(event.target.value)} rows={premium ? 3 : 2} placeholder={premium ? uiT("One link per line") : uiT("Paste one video link")} className="min-w-0 resize-none rounded-xl border border-soft bg-[var(--theme-surface)] p-3 text-xs font-normal" /></label><button type="submit" disabled={busy || !links.trim()} className="focus-room__primary justify-self-end">{busy ? uiT("Updating…") : !premium && items.length ? uiT("Replace video") : uiT("Add to Watch")}</button></form>}
    {!premium && editable && <UpgradeButton feature="Watch playlists and video queues" featureUnavailable />}
    {!editable && <p className="m-0 text-xs text-muted">{uiT("The room owner chooses the videos.")}</p>}
    <p role="status" className="min-h-5 text-xs text-[var(--theme-danger)]">{error}</p>
  </div></SidePanel>
}
