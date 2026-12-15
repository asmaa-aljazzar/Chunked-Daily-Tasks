import { useState } from 'react'
import TaskListBody from './TaskListBody'
import usePagination from '../../../hooks/usePagination'
import useListReorder from '../../../hooks/useListReorder'
import TaskRow from './TaskRow'
import TaskPanelActions from './TaskPanelActions'
import DayHabitRow from '../../habits/DayHabitRow'
import { timeRange } from '../dayData'

export default function FocusChunkPanel({ chunk, unassigned = false, all = false, tasks, habits = [], date, habitToday, onAddTask, onToggleTask, onToggleChecklist, onEditTask, onReviewTask, onRemoveTask, onRemoveTasks, onDuplicateTask, onSuggestTask, onReorderTasks, onReorderChecklist, reorderBusy, shiningTaskId, loading = false, actionsDisabled = false }) {
  const { items: visibleItems, controls } = usePagination([...habits.map((habit) => ({ habit })), ...tasks], 6)
  const name = all ? 'All tasks' : unassigned ? 'Unassigned tasks' : chunk?.name ?? 'Chunk tasks'
  const [selectionMode, setSelectionMode] = useState(false)
  const reorder = useListReorder(tasks.map(({ id }) => id), onReorderTasks, reorderBusy || selectionMode || tasks.some((task) => task.completionPending))
  const [selectedIds, setSelectedIds] = useState([])
  const [confirmingBulkDelete, setConfirmingBulkDelete] = useState(false)
  const [removingTasks, setRemovingTasks] = useState(false)
  const selectableTasks = tasks.filter((task) => !task.completionPending)
  const selectedTasks = selectableTasks.filter((task) => selectedIds.includes(task.id))
  const allSelected = selectableTasks.length > 0 && selectedTasks.length === selectableTasks.length

  async function deleteSelectedTasks() {
    setRemovingTasks(true)
    try {
      if (await onRemoveTasks(selectedTasks)) {
        setSelectedIds([])
        setSelectionMode(false)
        setConfirmingBulkDelete(false)
      }
    } finally {
      setRemovingTasks(false)
    }
  }

  return <section aria-label="Selected chunk tasks" className="h-full min-w-0 rounded-xl border border-soft bg-[var(--theme-surface)] p-4 sm:p-5">
    <header className="flex h-[6rem] flex-wrap items-center justify-between gap-3 border-b border-soft pb-3 sm:h-[4rem]">
      <div className="min-w-0"><h2 className="m-0 line-clamp-2 text-base font-semibold">{name}</h2><p className="mb-0 mt-1 min-h-4 text-[11px] text-muted">{[!loading && `${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`, habits.length > 0 && `${habits.length} ${habits.length === 1 ? 'habit' : 'habits'}`, chunk?.startTime && chunk?.endTime && timeRange(chunk)].filter(Boolean).join(' / ')}</p></div>
      <TaskPanelActions onAdd={onAddTask} onSuggest={onSuggestTask} disabled={actionsDisabled} />
    </header>
    {tasks.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 py-2">
      {selectionMode ? <>
        <label className="flex min-h-9 items-center gap-2 px-1 text-xs">
          <input type="checkbox" checked={allSelected} disabled={actionsDisabled || removingTasks || !selectableTasks.length} onChange={(event) => setSelectedIds(event.target.checked ? selectableTasks.map((task) => task.id) : [])} />
          Select all tasks
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-muted">{selectedTasks.length} selected</span>
          <button type="button" disabled={!selectedTasks.length || actionsDisabled || removingTasks} onClick={() => setConfirmingBulkDelete(true)}
            className="min-h-9 rounded-lg border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] px-3 text-[11px] font-semibold text-[var(--theme-danger)] disabled:opacity-50">Delete selected</button>
          <button type="button" disabled={actionsDisabled || removingTasks} onClick={() => { setSelectedIds([]); setSelectionMode(false); setConfirmingBulkDelete(false) }}
            className="min-h-9 rounded-lg border border-soft px-3 text-[11px] font-medium text-muted hover:bg-current/5 disabled:opacity-50">Cancel</button>
        </div>
      </> : <button type="button" disabled={actionsDisabled} aria-pressed={false} onClick={() => setSelectionMode(true)}
        className="min-h-9 rounded-lg border border-soft px-3 text-[11px] font-medium text-muted hover:bg-current/5 disabled:opacity-50">Select tasks</button>}
    </div>}
    {confirmingBulkDelete && <div role="alertdialog" aria-label="Confirm deleting selected tasks" aria-busy={removingTasks}
      className="my-3 rounded-lg border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] p-3">
      <p className="m-0 text-xs text-[var(--theme-danger)]">Delete {selectedTasks.length} selected {selectedTasks.length === 1 ? 'task' : 'tasks'}? You can undo this for 30 seconds.</p>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" disabled={removingTasks} onClick={() => setConfirmingBulkDelete(false)} className="min-h-8 rounded-md px-2 text-[11px] text-muted hover:bg-[var(--theme-tint)]">Cancel</button>
        <button type="button" disabled={removingTasks || !selectedTasks.length} onClick={deleteSelectedTasks} className="min-h-8 rounded-md bg-[var(--theme-danger)] px-3 text-[11px] font-semibold text-[var(--theme-surface)] disabled:opacity-50">{removingTasks ? 'Deleting…' : 'Delete tasks'}</button>
      </div>
    </div>}
    <TaskListBody key={chunk?.id ?? 'none'} controls={controls} label={chunk ? `${name} tasks` : name} loading={loading} scrollable>
      <div>{visibleItems.length ? visibleItems.map((item) => item.habit
        ? <DayHabitRow key={`habit-${item.habit.id}`} habit={item.habit} date={date} editable={Boolean(habitToday && date <= habitToday)} />
        : <TaskRow compact fixedHeight={!item.checklistItems?.length} key={item.id} task={item} shining={shiningTaskId === item.id} selectionMode={selectionMode}
          reorderHandle={reorder.enabled ? reorder.handle(item.id, item.title) : null} reorderRow={reorder.row(item.id)}
          onReorderChecklist={(ids) => onReorderChecklist(item, ids)} reorderBusy={reorderBusy}
          selected={selectedIds.includes(item.id)} onSelect={(checked) => setSelectedIds((ids) => checked ? [...ids, item.id] : ids.filter((id) => id !== item.id))}
          onToggle={(origin) => onToggleTask(item, false, origin)} onToggleChecklist={(checklistItem, completed, origin) => onToggleChecklist(item, checklistItem, completed, origin)} onEdit={() => onEditTask(item)} onReview={() => onReviewTask(item)} onRemove={() => onRemoveTask(item)} onDuplicate={() => onDuplicateTask(item)} />) : <p className="my-4 text-xs text-muted">{all ? 'No tasks for this day.' : unassigned ? 'No unassigned tasks.' : chunk ? 'No tasks in this chunk.' : 'No chunk selected.'}</p>}</div>

    </TaskListBody>
  </section>
}

