import Select from '../../components/ui/Select'
import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import SidePanel from '../../components/ui/SidePanel'
import { roomBackgroundPresets } from './focusMediaPresets'
import { linkedMedia } from './focusMediaSources'

export default function RoomBackgroundPanel({ room, selection, busy, action, onClose }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const [link, setLink] = useState('')
  const [format, setFormat] = useState('image')
  const [error, setError] = useState('')
  async function uploadFile(file) {
    const data = new FormData(); data.append('file', file)
    await action('background-file', data)
  }
  async function applySolo() {
    setError('')
    if (selection.source === 'device') return uploadFile(selection.file)
    const preset = roomBackgroundPresets.find((item) => item.label === selection.label)
    if (preset) return action('background', { preset: preset.preset })
    return action('background', { type: selection.type, url: selection.url, label: selection.label })
  }
  return <SidePanel title={uiT("Room background")} busy={busy} onClose={onClose}>
    <p className="mt-4 text-sm text-muted">{uiT("Your choice is shared with everyone in this room. Camera backgrounds and personal sounds stay separate.")}</p>
    <div className="mt-4 grid gap-2">{roomBackgroundPresets.map((item) => <button type="button" className="focus-room__secondary" key={item.preset} disabled={busy} aria-pressed={room.background?.preset === item.preset} onClick={() => action('background', { preset: item.preset })}>{item.label}</button>)}</div>
    <button type="button" className="focus-room__secondary mt-4" disabled={busy} onClick={applySolo}>{uiT("Use my Solo background")}</button>
    <form className="mt-5 grid gap-2" onSubmit={(event) => {
      event.preventDefault(); setError('')
      try { const media = linkedMedia(link, 'background', format); action('background', { type: media.type, url: media.url, label: media.label }) }
      catch (failure) { setError(failure.message) }
    }}>
      <label className="grid gap-1 text-xs">{uiT("Photo, video, or YouTube link")}<input type="url" required value={link} onChange={(event) => setLink(event.target.value)} className="rounded-lg border border-soft bg-[var(--theme-surface)] p-2 text-sm" placeholder="https://…" /></label>
      <label className="grid gap-1 text-xs">{uiT("Direct link type")}<Select className="rounded-lg border border-soft bg-[var(--theme-surface)] p-2 text-sm" value={format} onChange={(event) => setFormat(event.target.value)}><option value="image">{uiT("Photo")}</option><option value="video">{uiT("Video")}</option></Select></label>
      <button className="focus-room__secondary" disabled={busy}>{uiT("Share background")}</button>
    </form>
    <label className="mt-5 grid gap-2 text-xs">{uiT("Upload a photo or video (paid feature)")}<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) uploadFile(file); event.target.value = '' }} /></label>
    <p className="text-xs text-muted">{uiT("Photos: JPG/PNG/WebP up to 5 MB and 4096 × 4096. Videos: MP4/WebM up to 100 MB. Files are shared only with room members.")}</p>
    {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{error}</p>}
    <button type="button" className="focus-room__primary mt-4" disabled={busy} onClick={onClose}>{t("Done")}</button>
  </SidePanel>
}
