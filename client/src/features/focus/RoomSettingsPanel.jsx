import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import SidePanel from '../../components/ui/SidePanel'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'

export default function RoomSettingsPanel({ room, busy, action, onClose }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const [confirmRequired, setConfirmRequired] = useState(false)
  return <><SidePanel title={t("Room settings")} busy={busy} onClose={onClose}>
    <div className="mt-4 grid gap-5">
      <label className="grid gap-2 text-sm font-medium">{t("Room visibility")}<Select value={room.visibility} disabled={busy} onChange={(event) => action('settings', { visibility: event.target.value })} className="w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2">
          <option value="private">{uiT("Private — invite link only")}</option><option value="public">{uiT("Public — show in room discovery")}</option>
        </Select>
      </label>
      {room.media?.paused ? <p className="text-sm text-muted">{uiT("Cameras and microphones are temporarily paused.")}</p> : <label className="flex items-center justify-between gap-3 text-sm"><span>{uiT("Allow microphones")}</span><input type="checkbox" role="switch" checked={room.voice_open} disabled={busy} onChange={(event) => action('settings', { voice_open: event.target.checked })} /></label>}
      <label className="flex items-center justify-between gap-3 text-sm"><span>{uiT("Allow chat")}</span><input type="checkbox" role="switch" checked={room.chat_open} disabled={busy} onChange={(event) => action('settings', { chat_open: event.target.checked })} /></label>
      {!room.media?.paused && <><label className="grid gap-2 text-sm font-medium">{t("Camera policy")}<Select value={room.camera_policy} disabled={busy} className="w-full rounded-lg border border-soft bg-[var(--theme-surface)] px-3 py-2" onChange={(event) => event.target.value === 'required' ? setConfirmRequired(true) : action('settings', { camera_policy: event.target.value })}>
        <option value="disabled">{t("Disabled")}</option><option value="optional" disabled={!room.media?.enabled}>{t("Optional")}</option><option value="required" disabled={!room.media?.enabled}>{t("Required")}</option>
      </Select></label>
      <p className="m-0 text-xs text-muted">{uiT("Changing camera or microphone permissions reconnects room media and stops current devices. Participants explicitly preview their camera again. Disabled cameras cannot publish video.")}</p></>}
      <button type="button" className="min-h-10 justify-self-start rounded-lg border border-soft px-4 text-sm hover:bg-[var(--theme-tint)] disabled:opacity-50" disabled={busy} onClick={onClose}>{t("Done")}</button>
    </div>
  </SidePanel>{confirmRequired && <Modal title={uiT("Require cameras?")} mascot={null} className="max-w-md" onClose={() => { if (!busy) setConfirmRequired(false) }}><p className="mt-3 text-sm">{uiT("Everyone, including you, will have 60 seconds to preview and enable a camera or leave. No camera will turn on automatically.")}</p><div className="mt-5 flex justify-end gap-2"><button type="button" disabled={busy} className="focus-room__secondary" onClick={() => setConfirmRequired(false)}>{t("Cancel")}</button><button type="button" disabled={busy} className="focus-room__primary" onClick={async () => { if (await action('settings', { camera_policy: 'required', confirm_camera_required: true })) setConfirmRequired(false) }}>{uiT("Require cameras")}</button></div></Modal>}</>
}
