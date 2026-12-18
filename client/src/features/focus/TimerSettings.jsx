import { useState } from 'react'
import Modal from '../../components/ui/Modal'

const fields = [
  ['focus', 'Focus minutes', 120], ['short', 'Short break minutes', 60], ['long', 'Long break minutes', 120],
  ['interval', 'Sessions before a long break', 12], ['goal', 'Session goal', 20],
]

export default function TimerSettings({ settings, onSave, onClose, room, busy = false }) {
  const [draft, setDraft] = useState(() => room ? { ...settings, name: room.name, member_limit: room.member_limit } : settings)
  return <Modal title={room ? "Room timer settings" : "Timer settings"} className="max-w-lg" onClose={() => { if (!busy) onClose() }}>
    <form className="mt-4 grid gap-3" onSubmit={(event) => {
      event.preventDefault()
      onSave(draft)
    }}>
      {room && <>
        <label className="grid gap-1 text-sm">Room name<input required maxLength={70} className="focus-media__input" value={draft.name}
          onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></label>
        <label className="flex items-center justify-between gap-3 text-sm">Member limit (up to 10)
          <input required type="number" min={Math.max(2, room.members.length)} max="10" className="focus-media__input w-20"
            value={draft.member_limit} onChange={(event) => setDraft((current) => ({ ...current, member_limit: event.target.value }))} /></label>
        <p className="text-xs text-muted">Duration changes apply to the next timer or after a reset.</p>
      </>}
      {fields.map(([key, label, max]) => <label className="flex items-center justify-between gap-3 text-sm" key={key}>
        {label}
        <input className="w-20 rounded-lg border border-soft bg-[var(--theme-surface)] px-2 py-1"
          required type="number" min="1" max={max} step="1" value={draft[key]}
          onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value === '' ? '' : Number(event.target.value) }))} />
      </label>)}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.autoStart}
        onChange={(event) => setDraft((current) => ({ ...current, autoStart: event.target.checked }))} /> Auto-start the next timer</label>
      <button className="focus-room__primary justify-self-end" type="submit" disabled={busy}>Save settings</button>
    </form>
  </Modal>
}

