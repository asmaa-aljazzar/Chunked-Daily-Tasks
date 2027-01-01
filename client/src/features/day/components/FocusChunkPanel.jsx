import { remainingTimeLabel } from '../chunkTimes'
import { useI18n } from '../../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import Icon from '../../../components/ui/Icon'
import QuickTaskEntry from './QuickTaskEntry'
import TaskListBody from './TaskListBody'
import usePagination from '../../../hooks/usePagination'
import useListReorder from '../../../hooks/useListReorder'
import TaskRow from './TaskRow'
import TaskPanelActions from './TaskPanelActions'
import DayHabitSection from './DayHabitSection'
import { timeRange } from '../dayData'
import Modal from '../../../components/ui/Modal'
import Select from '../../../components/ui/Select'

export default function FocusChunkPanel({ chunk, chunks = [], remainingMinutes, onSetTimes, unassigned = false, all = false, tasks, habits = [], habitsCollapsed, onToggleHabits, date, habitToday, onAddTask, onQuickAddTask, onToggleTask, onToggleChecklist, onEditTask, onReviewTask, onRemoveTask, onRemoveTasks, onMoveTasks, onDuplicateTask, onSuggestTask, onReorderTasks, onReorderChecklist, reorderBusy, shiningTaskId, loading = false, actionsDisabled = false }) {
  const { t, language } = useI18n()
  const { items: visibleItems, controls } = usePagination(tasks, 10)
  const name = all ? t('All tasks') : unassigned ? t('Unassigned tasks') : chunk?.displayName ?? chunk?.name ?? t('Chunk tasks')
  const [selectionMode, setSelectionMode] = useState(false)
  const reorder = useListReorder(tasks.map(({ id }) => id), onReorderTasks || (selectionMode ? () => {} : undefined), reorderBusy || tasks.some((task) => task.completionPending), 'task')
  const [moving, setMoving] = useState(false)
  const [moveDate, setMoveDate] = useState(date)
  const [moveChunk, setMoveChunk] = useState(String(chunk?.id ?? ''))
  const [selectedIds, setSelectedIds] = useState([])
  const [confirmingBulkDelete, setConfirmingBulkDelete] = useState(false)
  const [removingTasks, setRemovingTasks] = useState(false)
  const selectableTasks = tasks.filter((task) => !task.completionPending)
  const selectedTasks = selectableTasks.filter((task) => selectedIds.includes(task.id))
  const allSelected = selectableTasks.length > 0 && selectedTasks.length === selectableTasks.length

  const [quickPosition, setQuickPosition] = useState(null)
  const [quickTitle, setQuickTitle] = useState('')
  const [quickSaving, setQuickSaving] = useState(false)
  const quickPending = useRef(false)
  const quickTop = useRef(null)
  const quickBottom = useRef(null)
  const [pendingReveal, setPendingReveal] = useState(null)
  const [revealId, setRevealId] = useState(null)
  const quickDisabled = actionsDisabled || loading || reorderBusy || quickSaving

  useEffect(() => {
    if (pendingReveal == null) return
    const index = tasks.findIndex(task => task.id === pendingReveal)
    if (index < 0) return
    const page = Math.floor(index / controls.pageSize) + 1
    if (page !== controls.page) controls.onPageChange(page)
    setRevealId(pendingReveal)
    setPendingReveal(null)
  }, [pendingReveal, tasks, controls])

  function closeQuick() {
    const previous = quickPosition
    setQuickPosition(null)
    requestAnimationFrame(() => (previous === 'top' ? quickTop : quickBottom).current?.focus({ preventScroll: true }))
  }

  async function submitQuick() {
    if (quickDisabled || quickPending.current || !quickTitle.trim()) return
    quickPending.current = true
    setQuickSaving(true)
    try {
      const saved = await onQuickAddTask(quickTitle)
      if (saved) {
        setQuickTitle('')
        setPendingReveal(saved.id)
      }
    } finally {
      quickPending.current = false
      setQuickSaving(false)
    }
  }

  const quickButton = position => <button type="button" ref={position === 'top' ? quickTop : quickBottom} aria-expanded={quickPosition === position} disabled={quickDisabled}
    className={position === 'top' ? 'quick-task-trigger inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-soft px-3 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50' : 'quick-task-trigger inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-soft px-3 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50'}
    onClick={() => setQuickPosition(position)}><Icon name="plus" size={14}/>{t('Quick add')}</button>
  const quickEntry = <QuickTaskEntry title={quickTitle} onChange={setQuickTitle} onSubmit={submitQuick} onClose={closeQuick} disabled={quickDisabled} saving={quickSaving}/>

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

  return <section aria-label={t("Selected chunk tasks")} className="flex min-w-0 flex-1 flex-col rounded-xl border border-soft bg-[var(--theme-surface)] p-4 sm:p-5">
    <header className="flex min-h-[6rem] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-soft pb-3 sm:min-h-[4rem]">
      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="m-0 line-clamp-2 text-base font-semibold">{name}</h2>{remainingMinutes!=null&&<span className="inline-flex items-center gap-1 rounded-full bg-[var(--theme-tint)] px-2 py-1 text-[11px] font-semibold tabular-nums text-[var(--primary)]"><Icon name="clock" size={13}/>{remainingTimeLabel(remainingMinutes,t)}</span>}{onSetTimes&&<button type="button" onClick={onSetTimes} className="rounded-full border border-soft px-2 py-1 text-[11px] font-semibold text-[var(--primary)]">{t('Set time ranges')}</button>}</div><p className="mb-0 mt-1 min-h-4 text-[11px] text-muted">{[!loading && t('{count} tasks', { count: tasks.length }), habits.length > 0 && t('{count} habits', { count: habits.length }), chunk?.startTime && chunk?.endTime && timeRange(chunk, language)].filter(Boolean).join(' / ')}</p></div>
      <TaskPanelActions onAdd={onAddTask} onSuggest={onSuggestTask} disabled={actionsDisabled} />
    </header>
    <DayHabitSection habits={habits} date={date} habitToday={habitToday} collapsed={habitsCollapsed} onToggle={onToggleHabits} />
    {(tasks.length > 0 || onQuickAddTask) && <div className="flex flex-wrap items-center justify-between gap-2 py-2">
      {selectionMode ? <>
        <label className="flex min-h-9 items-center gap-2 px-1 text-xs">
          <input type="checkbox" checked={allSelected} disabled={actionsDisabled || removingTasks || !selectableTasks.length} onChange={(event) => setSelectedIds(event.target.checked ? selectableTasks.map((task) => task.id) : [])} />{t("Select all tasks")}</label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-muted">{t('{count} selected', { count: selectedTasks.length })}</span>
          {onMoveTasks && <button type="button" disabled={!selectedTasks.length || actionsDisabled || reorderBusy} onClick={() => setMoving(true)} className="min-h-9 rounded-lg border border-soft px-3 text-[11px] font-semibold text-[var(--primary)]">{t("Move selected")}</button>}
          <button type="button" disabled={!selectedTasks.length || actionsDisabled || removingTasks} onClick={() => setConfirmingBulkDelete(true)}
            className="min-h-9 rounded-lg border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] px-3 text-[11px] font-semibold text-[var(--theme-danger)] disabled:opacity-50">{t("Delete selected")}</button>
          <button type="button" disabled={actionsDisabled || removingTasks} onClick={() => { setSelectedIds([]); setSelectionMode(false); setConfirmingBulkDelete(false) }}
            className="min-h-9 rounded-lg border border-soft px-3 text-[11px] font-medium text-muted hover:bg-current/5 disabled:opacity-50">{t("Cancel")}</button>
        </div>
      </> : <div className="flex flex-wrap items-center gap-2">
        {tasks.length > 0 && <button type="button" disabled={actionsDisabled} aria-pressed={false} onClick={() => setSelectionMode(true)}
          className="min-h-9 rounded-lg border border-soft px-3 text-[11px] font-medium text-muted hover:bg-current/5 disabled:opacity-50">{t("Select tasks")}</button>}
        {onQuickAddTask && quickButton('top')}
      </div>}
    </div>}
    {onQuickAddTask && !selectionMode && quickPosition === 'top' && <div className="mb-2">{quickEntry}</div>}
    {confirmingBulkDelete && <div role="alertdialog" aria-label={t("Confirm deleting selected tasks")} aria-busy={removingTasks}
      className="my-3 rounded-lg border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] p-3">
      <p className="m-0 text-xs text-[var(--theme-danger)]">{t('Delete {count} selected tasks? You can undo this for 30 seconds.', { count: selectedTasks.length })}</p>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" disabled={removingTasks} onClick={() => setConfirmingBulkDelete(false)} className="min-h-8 rounded-md px-2 text-[11px] text-muted hover:bg-[var(--theme-tint)]">{t("Cancel")}</button>
        <button type="button" disabled={removingTasks || !selectedTasks.length} onClick={deleteSelectedTasks} className="min-h-8 rounded-md bg-[var(--theme-danger)] px-3 text-[11px] font-semibold text-[var(--theme-surface)] disabled:opacity-50">{t(removingTasks ? 'Deleting…' : 'Delete tasks')}</button>
      </div>
    </div>}
    <TaskListBody key={chunk?.id ?? 'none'} controls={controls} revealTaskId={revealId} label={chunk ? t("{value1} tasks", {value1: name}) : name} loading={loading} scrollable>
      <div className="task-list-rows">{visibleItems.length ? visibleItems.map((item) => <TaskRow compact fixedHeight key={item.id} task={item} shining={shiningTaskId === item.id} selectionMode={selectionMode}
          reorderHandle={reorder.enabled ? { ...reorder.handle(item.id, item.title), onDragStart: (event) => { reorder.handle(item.id, item.title).onDragStart(event); if (selectionMode && selectedIds.includes(item.id)) event.dataTransfer.setData('application/x-chunked-task-ids', JSON.stringify(selectedIds)) } } : null} reorderRow={reorder.row(item.id)}
          onReorderChecklist={(ids) => onReorderChecklist(item, ids)} reorderBusy={reorderBusy}
          selected={selectedIds.includes(item.id)} onSelect={(checked) => setSelectedIds((ids) => checked ? [...ids, item.id] : ids.filter((id) => id !== item.id))}
          onToggle={(origin) => onToggleTask(item, false, origin)} onToggleChecklist={(checklistItem, completed, origin) => onToggleChecklist(item, checklistItem, completed, origin)} onEdit={() => onEditTask(item)} onReview={() => onReviewTask(item)} onRemove={() => onRemoveTask(item)} onDuplicate={() => onDuplicateTask(item)} />) : <p className="my-4 text-xs text-muted">{t(all ? 'No tasks for this day.' : unassigned ? 'No unassigned tasks.' : chunk ? 'No tasks in this chunk.' : 'No chunk selected.')}</p>}</div>

    </TaskListBody>
    {onQuickAddTask && !selectionMode && <div className="mt-auto pt-2">{quickPosition === 'bottom' ? quickEntry : quickButton('bottom')}</div>}
    {moving && <Modal title={t("Move selected tasks")} mascot={null} className="max-w-md" onClose={() => { if (!reorderBusy) setMoving(false) }}><form className="mt-4 grid gap-4" onSubmit={async (event) => { event.preventDefault(); if (await onMoveTasks(selectedTasks, { plannedDate: moveDate, chunkId: moveChunk ? Number(moveChunk) : null })) { setMoving(false); setSelectedIds([]); setSelectionMode(false) } }}><label className="grid gap-2 text-xs font-semibold">{t("Date")}<input type="date" required value={moveDate} onChange={(event) => setMoveDate(event.target.value)} className="rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2 text-sm" /></label><label className="grid gap-2 text-xs font-semibold">{t("Chunk")}<Select value={moveChunk} onChange={(event) => setMoveChunk(event.target.value)}><option value="">{t("Unassigned")}</option>{chunks.map((item) => <option key={item.id} value={item.id}>{item.displayName ?? item.name}</option>)}</Select></label><button type="submit" disabled={reorderBusy || !selectedTasks.length} className="focus-room__primary justify-self-end">{t('Move {count} tasks', { count: selectedTasks.length })}</button></form></Modal>}
  </section>
}

