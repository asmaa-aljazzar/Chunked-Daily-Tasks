import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import SidePanel from '../../components/ui/SidePanel'

export default function RoomTasks({ title, onClose, busy, ...props }) {
  return <SidePanel title={title} busy={busy} onClose={onClose}><RoomTaskList {...props} busy={busy}/></SidePanel>
}

export function RoomTaskList({ items, shared, editable, busy, onSave, autoSave = false }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const [draft, setDraft] = useState(items)
  const [sharing, setSharing] = useState(Boolean(shared))
  const [newTitle, setNewTitle] = useState('')
  const displayed = editable && !autoSave ? draft : items
  async function change(next) {
    if (busy) return false
    if (autoSave) return await onSave(next, sharing)
    setDraft(next)
    return true
  }

  async function add(event) {
    event.preventDefault()
    const task = newTitle.trim()
    if (!task || displayed.length >= 40 || busy) return
    if (await change([...displayed, { id: crypto.randomUUID(), title: task, done: false }])) setNewTitle('')
  }

  return <div className="mt-4 grid gap-3">
      {displayed.length === 0 && <p className="text-sm text-muted">{uiT("No tasks yet.")}</p>}
      <ul className="grid gap-1.5">
        {displayed.map((task) => <li key={task.id} className="flex items-start gap-2 rounded-lg border border-soft p-2">
          <label className="flex min-w-0 flex-1 items-start gap-2">
            <input type="checkbox" checked={task.done} disabled={!editable || busy}
              onChange={() => change(displayed.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))} />
            <span className={task.done ? 'break-words line-through' : 'break-words'}>{task.title}</span>
          </label>
          {editable && <button type="button" className="text-xs text-muted" aria-label={uiT("Remove {value1}", {value1: task.title})} disabled={busy}
            onClick={() => change(displayed.filter((item) => item.id !== task.id))}>{t("Remove")}</button>}
        </li>)}
      </ul>
      {editable && <>
        <form onSubmit={add} className="flex gap-2">
          <input value={newTitle} className="focus-media__input min-w-0 flex-1" aria-label={uiT("New room task")} placeholder={t("Add a task")} maxLength={160}
            onChange={(event) => setNewTitle(event.target.value)} />
          <button className="focus-room__secondary shrink-0 whitespace-nowrap" type="submit" disabled={busy || !newTitle.trim() || displayed.length >= 40}>{t("Add")}</button>
        </form>
        {shared !== undefined && <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={sharing} disabled={busy} onChange={(event) => setSharing(event.target.checked)} />{" " + uiT("Share my list with the room")}</label>}
        {!autoSave && <button type="button" className="focus-room__primary justify-self-end" disabled={busy || Boolean(newTitle.trim())}
          onClick={() => onSave(draft, sharing)}>{uiT("Save list")}</button>}
      </>}
    </div>
}
