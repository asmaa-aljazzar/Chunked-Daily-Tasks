import { useId, useRef, useState } from 'react'
import SidePanel from '../../components/ui/SidePanel'
import { useI18n } from '../locale/useI18n'
import FocusDayTasks from './FocusDayTasks'
import { RoomTaskList } from './RoomTasks'

export default function RoomTasksPanel({ initialTab = 'room', room, host, busy, action, onClose }) {
  const { t } = useI18n()
  const [tab, setTab] = useState(initialTab)
  const id = useId()
  const tabs = ['room', 'my']
  const buttons = useRef({})
  function keyDown(event, current) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 'room' : event.key === 'End' ? 'my' : tabs.find((item) => item !== current)
    setTab(next)
    buttons.current[next]?.focus()
  }
  return <SidePanel title={t("Tasks")} onClose={onClose} className="room-task-drawer" keyboardAware>
    <div className="room-task-tabs mt-4 grid grid-cols-2 gap-1 rounded-xl bg-[var(--theme-tint)] p-1" role="tablist" aria-label={t("Tasks")}>
      {tabs.map((item) => <button key={item} ref={(node) => { buttons.current[item] = node }} type="button" role="tab" id={id + '-' + item + '-tab'} aria-controls={id + '-' + item} aria-selected={tab === item} tabIndex={tab === item ? 0 : -1} onKeyDown={(event) => keyDown(event, item)} onClick={() => setTab(item)} className="room-task-tab">{t(item === 'room' ? "Room tasks" : "My tasks")}</button>)}
    </div>
    <div id={id + '-room'} role="tabpanel" aria-labelledby={id + '-room-tab'} hidden={tab !== 'room'}>
      <p className="mt-3 text-xs text-muted">{t(host ? "Create tasks for everyone in this room. Changes are shared immediately." : "The room owner creates and updates the shared tasks.")}</p>
      <RoomTaskList items={room.room_tasks ?? []} editable={host} busy={busy} autoSave onSave={(items) => action('tasks', { scope: 'room', items })}/>
    </div>
    <div id={id + '-my'} role="tabpanel" aria-labelledby={id + '-my-tab'} hidden={tab !== 'my'}>
      {tab === "my" && <div className="mt-4"><FocusDayTasks sharing={room.my_tasks} sharingBusy={busy} shareInline onShare={(input) => action('day-tasks', input)}/></div>}
    </div>
  </SidePanel>
}