import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import SidePanel from '../../components/ui/SidePanel'
import Icon from '../../components/ui/Icon'
import TaskStepCheckbox from '../day/components/TaskStepCheckbox'
import './roomCommunication.css'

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

  return <div className="room-task-list mt-4">
      {displayed.length === 0 && <p className="text-sm text-muted">{uiT("No tasks yet.")}</p>}
      {displayed.length > 0 && <ul className="room-task-list__items">
        {displayed.map((task) => <li key={task.id} className="room-task-list__row">
          <label className="room-task-list__label">
            <TaskStepCheckbox checked={task.done} disabled={!editable || busy}
              onChange={() => change(displayed.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))} />
            <span className={task.done ? 'room-task-list__title text-muted line-through' : 'room-task-list__title'}>{task.title}</span>
          </label>
          {editable && <button type="button" className="room-task-list__remove" title={t("Remove")} aria-label={uiT("Remove {value1}", {value1: task.title})} disabled={busy}
            onClick={() => change(displayed.filter((item) => item.id !== task.id))}><Icon name="trash" size={17} /></button>}
        </li>)}
      </ul>}
      {editable && <>
        <form onSubmit={add} className="room-task-list__form">
          <input value={newTitle} className="room-task-list__input focus-media__input" aria-label={uiT("New room task")} placeholder={t("Add a task")} maxLength={160}
            onChange={(event) => setNewTitle(event.target.value)} />
          <button className="room-task-list__add" type="submit" disabled={busy || !newTitle.trim() || displayed.length >= 40}>{t("Add")}</button>
        </form>
        {shared !== undefined && <label className="flex items-center gap-2 text-sm">
          <TaskStepCheckbox checked={sharing} disabled={busy} onChange={(event) => setSharing(event.target.checked)} />{" " + uiT("Share my list with the room")}</label>}
        {!autoSave && <button type="button" className="focus-room__primary justify-self-end" disabled={busy || Boolean(newTitle.trim())}
          onClick={() => onSave(draft, sharing)}>{uiT("Save list")}</button>}
      </>}
    </div>
}
