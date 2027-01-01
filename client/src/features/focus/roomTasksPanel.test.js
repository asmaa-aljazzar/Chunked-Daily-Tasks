import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8')
test('room tasks drawer exposes distinct shared and private-day task tabs', () => {
  const panel = read('./RoomTasksPanel.jsx')
  assert.match(panel, /tabs = \['room', 'my'\]/)
  assert.match(panel, /role="tablist"/)
  assert.match(panel, /editable=\{host\} busy=\{busy\} autoSave/)
  assert.match(panel, /scope: 'room', items/)
  assert.match(panel, /sharing=\{room.my_tasks\} sharingBusy=\{busy\} shareInline/)
  assert.match(panel, /action\('day-tasks', input\)/)
  assert.match(read('./SharedFocusRoom.jsx'), /<RoomTasksPanel key=\{taskList\}/)
})
test('adding shared room tasks saves immediately; Day task sharing uses an independent selection', () => {
  const tasks = read('./RoomTasks.jsx')
  assert.match(tasks, /if \(autoSave\) return await onSave\(next, sharing\)/)
  assert.match(tasks, /if \(await change\(\[\.\.\.displayed, \{ id: crypto.randomUUID\(\), title: task, done: false \}\]\)\) setNewTitle\(''\)/)
  const day = read('./FocusDayTasks.jsx')
  assert.match(day, /aria-pressed=\{selectedIds.includes\(task.id\)\}/)
  assert.match(day, /onShare && !shareInline && <details/)
})
test('shared room task rows align the shared round checkbox, title, icon action and accessible input', () => {
  const tasks = read('./RoomTasks.jsx')
  const css = read('./roomCommunication.css')
  assert.match(tasks, /<TaskStepCheckbox checked=\{task.done\}/)
  assert.match(tasks, /aria-label=\{uiT\("Remove \{value1\}"/)
  assert.match(tasks, /<Icon name="trash"/)
  assert.match(css, /\.room-task-list__row\s*\{[^}]*align-items: center/)
  assert.match(css, /\.room-task-list__label\s*\{[^}]*align-items: center/)
  assert.match(css, /\.room-task-list__form\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\) auto/)
  assert.match(css, /\.room-task-list__input:focus-visible[^}]*outline: 1px solid/)
})
