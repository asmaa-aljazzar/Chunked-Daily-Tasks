import { useI18n } from '../locale/useI18n'
import { useRef, useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'
import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import Select from '../../components/ui/Select'
import { clearModalDraft, modalDraftKey, useModalDraft } from '../../hooks/useModalDraft'
import { clearDayMutationError, fetchDay, saveDayTask, setDayTaskCompletion, setTaskChecklistCompletion, updateDayOrder } from '../../store/slices/daySlice.js'
import useCurrentChunk from '../day/hooks/useCurrentChunk'
import { chunkLabel } from '../day/dayLabels'
import TaskDialog from '../day/components/TaskDialog'
import FocusTaskItem from './FocusTaskItem'
import { useFocusWorkspace } from './FocusSessionContext'
import { sessionReviewMode } from './sessionReview'

const empty = []

export default function FocusDayTasks({ sharing, onShare, sharingBusy = false, onReaction, shareInline = false }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const store = useStore()
  const userId = useSelector((state) => state.auth.user?.id)
  const rhythm = useSelector((state) => state.day.activeDayStructure)
  const chunks = rhythm?.chunks ?? empty
  const { today, currentChunk } = useCurrentChunk(chunks)
  const tasks = useSelector((state) => state.day.tasksByDate[today]?.tasks ?? empty)
  const loadError = useSelector((state) => state.day.error)
  const pending = useSelector((state) => state.day.pendingCompletions)
  const busy = useSelector((state) => state.day.mutationStatus === 'loading')
  const error = useSelector((state) => state.day.mutationError)
  const { activity, celebrateTask, celebrateDay, celebrateActivity } = useFocusWorkspace()
  const key = modalDraftKey(userId, 'focus-day-task')
  const [form, setForm] = useModalDraft(key, 'form', null)
  const [choice, setChoice] = useState(() => {
    try { return localStorage.getItem(`chunked:focus-chunk:${userId}`) || '' } catch { return '' }
  })
  const [feedback, setFeedback] = useState('')
  const [shining, setShining] = useState(null)
  const dragged = useRef(null)
  const effectiveChoice = choice === 'unassigned' || chunks.some((chunk) => String(chunk.id) === choice) ? choice : ''
  const focusChunk = effectiveChoice === 'unassigned' ? null : chunks.find((chunk) => String(chunk.id) === effectiveChoice) ?? currentChunk
  const chunkId = focusChunk?.id ?? null
  const list = tasks.filter((task) => (task.chunkId ?? null) === chunkId)
  const selectedIds = sharing?.source === 'day' && sharing.chunk_id === chunkId && Array.isArray(sharing.task_ids) ? sharing.task_ids : []
  const editing = form?.taskId ? tasks.find((task) => task.id === form.taskId) : undefined
  const fieldsKey = `${key}:fields:${form?.taskId || 'new'}`



  function choose(value) {
    setChoice(value)
    try { localStorage.setItem(`chunked:focus-chunk:${userId}`, value) } catch { /* Selection remains usable for this visit. */ }
  }
  function close(discard = true) {
    if (discard) { clearModalDraft(fieldsKey); setForm(null) }
    else setForm((current) => ({ ...current, open: false }))
  }
  async function saveTask(input) {
    const result = await dispatch(saveDayTask(input))
    if (saveDayTask.fulfilled.match(result)) close()
  }
  async function toggle(task, checked, checkbox, step) {
    setFeedback('')
    const completedAt = checked ? new Date().toISOString() : null
    const result = await dispatch(step ? setTaskChecklistCompletion({ taskId: task.id, itemId: step.id, completed: checked, completedAt }) : setDayTaskCompletion({ id: task.id, completedAt }))
    if (result.meta.requestStatus !== 'fulfilled') { setFeedback(result.payload?.message || 'Could not update this task. Try again.'); return }
    if (!checked) { setShining((id) => id === task.id ? null : id); return }
    if (checkbox?.isConnected) celebrateTask(checkbox.getBoundingClientRect())
    celebrateActivity(today, activity?.completed_today)
    const current = store.getState().day.tasksByDate[today]?.tasks ?? empty
    const allDone = current.length && current.every((item) => item.completedAt)
    if (result.payload?.completedAt) { setShining(task.id); onReaction?.({ id: result.meta.requestId, date: today, mood: allDone ? 'party' : 'happy' }) }
    if (allDone) celebrateDay()
  }
  async function reorder(from, to, task) {
    const items = task ? task.checklistItems : list
    if (busy || from == null || from === to || to < 0 || to >= items.length) return
    const ids = items.map((item) => item.id)
    const [id] = ids.splice(from, 1); ids.splice(to, 0, id)
    const result = await dispatch(updateDayOrder({ ids, date: today, chunkId, taskId: task?.id }))
    if (result.meta.requestStatus === 'rejected') setFeedback(result.payload?.message || 'Could not save the order.')
  }
  function open(task) { dispatch(clearDayMutationError()); setForm({ open: true, date: today, chunkId, taskId: task?.id }) }
  function share(shared, taskIds = selectedIds) { return onShare?.({ shared, chunk_id: chunkId, task_ids: taskIds }) }

  return <div className="grid min-w-0 gap-3">
    <div className="focus-room__task-header grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
      <Select aria-label={uiT("Choose task chunk")} hoverLabel={focusChunk ? chunkLabel(rhythm,focusChunk,t) : t("Unassigned")} value={effectiveChoice} onChange={(event) => choose(event.target.value)} className={!effectiveChoice ? 'focus-room__current-select' : undefined}>
        <option value="">{uiT("Follow time")}{currentChunk ? ` · ${chunkLabel(rhythm,currentChunk,t)}` : ''}</option>
        {chunks.map((chunk) => <option key={chunk.id} value={chunk.id}>{chunkLabel(rhythm,chunk,t)}</option>)}
        <option value="unassigned">{t("Unassigned")}</option>
      </Select>
      <Link className={`inline-flex items-center gap-1 whitespace-nowrap text-sm ${sessionReviewMode ? 'pointer-events-none opacity-40' : ''}`} to="/day" tabIndex={sessionReviewMode ? -1 : undefined}><Icon name="compass" size={16} />{t("Open Day")}</Link>
    </div>
    <span className="text-xs text-muted">{focusChunk ? chunkLabel(rhythm,focusChunk,t) : uiT("Unassigned")} · {list.filter((task) => task.completedAt).length}/{list.length}{" " + uiT("complete")}</span>
    {shareInline && <div className="flex flex-wrap items-center justify-between gap-2"><p className="m-0 text-xs text-muted">{uiT("Use the share icon to select which tasks others can see.")}</p>{sharing?.shared && <button type="button" className="text-xs underline" disabled={sharingBusy} onClick={() => share(false, [])}>{t("Stop sharing my list")}</button>}</div>}
    {(feedback || error) && <p role="alert" className="text-sm text-[var(--theme-danger)]">{feedback || error.message}</p>}
    {loadError ? <button type="button" className="focus-room__secondary" onClick={() => dispatch(fetchDay(today))}>{uiT("Retry loading tasks")}</button>
      : list.length ? <ul className="focus-room__tasks max-h-[48dvh] overflow-y-auto overscroll-contain pe-1" aria-label={t("My Day tasks")}>
        {list.map((task, index) =>           <FocusTaskItem key={task.id} dropProps={{ onDragOver: (event) => { if (dragged.current !== null) event.preventDefault() }, onDrop: (event) => { if (dragged.current === null) return; event.preventDefault(); reorder(dragged.current, index); dragged.current = null } }} task={task} pending={pending[task.id]} busy={busy} completed={Boolean(pending[task.id] && !pending[task.id].steps ? pending[task.id].completedAt : task.completedAt)} onToggle={toggle} onEdit={() => open(task)}
                        extraAction={shareInline && onShare ? <button type="button" className="focus-task-share" aria-pressed={selectedIds.includes(task.id)} disabled={sharingBusy} title={uiT(selectedIds.includes(task.id) ? "Stop sharing task" : "Share task with room")} aria-label={uiT(selectedIds.includes(task.id) ? "Stop sharing {value1}" : "Share {value1} with room", {value1: task.title})} onClick={() => share(true, selectedIds.includes(task.id) ? selectedIds.filter((id) => id !== task.id) : [...selectedIds, task.id])}><Icon name={selectedIds.includes(task.id) ? "check" : "link"} size={16}/></button> : undefined}
            shining={shining === task.id} onShineEnd={() => setShining((id) => id === task.id ? null : id)} onStepMove={(from, to) => reorder(from, to, task)}
            dragProps={{ draggable: !busy, onDragStart: (event) => { dragged.current = index; event.dataTransfer.setData('text/plain', `task:${task.id}`) }, onDragEnd: () => { dragged.current = null }, onKeyDown: (event) => { if (['ArrowUp', 'ArrowDown'].includes(event.key)) { event.preventDefault(); reorder(index, index + (event.key === 'ArrowUp' ? -1 : 1)) } } }} />)}
      </ul> : <p className="text-sm text-muted">{t("No tasks here yet.")}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="focus-room__secondary inline-flex items-center gap-1" disabled={busy} onClick={() => form && !form.open ? setForm({ ...form, open: true }) : open()}><Icon name="plus" size={16} />{form && !form.open ? uiT("Continue draft") : uiT("Add task")}</button>
    </div>
    {onShare && !shareInline && <details className="rounded-xl border border-soft p-3">
      <summary className="cursor-pointer text-sm font-medium">{t("Share selected tasks with this room")}</summary>
      <p className="my-2 text-xs text-muted">{uiT("Only selected task titles and completion states are shared. Others cannot edit them.")}</p>
      <div className="grid max-h-48 gap-2 overflow-y-auto">
        {list.map((task) => <label key={task.id} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={selectedIds.includes(task.id)} disabled={sharingBusy} onChange={(event) => share(true, event.target.checked ? [...selectedIds, task.id] : selectedIds.filter((id) => id !== task.id))} /><span className="break-words">{task.title}</span></label>)}
      </div>
      {sharing?.shared && <button type="button" className="mt-3 text-sm underline" disabled={sharingBusy} onClick={() => share(false, [])}>{t("Stop sharing my list")}</button>}
    </details>}
    {form?.open && (!form.taskId || editing) && <TaskDialog key={fieldsKey} draftKey={fieldsKey} task={editing} date={form.date} initialChunkId={form.chunkId} chunks={chunks} isSaving={busy} error={error} onSave={saveTask} onClose={() => close()} onKeepDraft={() => close(false)} />}
  </div>
}
