import { useModalDraft } from '../../../hooks/useModalDraft'
import { useId, useState } from 'react'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import Select from '../../../components/ui/Select'
import TextField from '../../../components/ui/TextField'
import SproutMascot from '../../../components/user/SproutMascot'
import { TASK_TITLE_HINT, TASK_TITLE_MAX_LENGTH } from '../taskLimits'
import TaskAiSuggestion from './TaskAiSuggestion'
import GoalSelect from '../../goals/GoalSelect'
import TaskStepCheckbox from './TaskStepCheckbox'

export default function TaskDialog({ draftKey, chunks, date, task, initialChunkId, initialGoalId, onClose, onSave, isSaving = false, error }) {
  const formId = useId()
  const [title, setTitle] = useModalDraft(draftKey, 'title', task?.title ?? '')
  const [description, setDescription] = useModalDraft(draftKey, 'description', task?.description ?? '')
  const [chunkId, setChunkId] = useModalDraft(draftKey, 'chunkId', String(task ? (task.chunkId ?? '') : (initialChunkId ?? '')))
  const [priority, setPriority] = useModalDraft(draftKey, 'priority', task?.priority ?? 'medium')
  const [goalId, setGoalId] = useModalDraft(draftKey, 'goalId', String(task ? (task.goalId ?? '') : (initialGoalId ?? '')))
  const [checklistItems, setChecklistItems] = useModalDraft(draftKey, 'checklistItems', task?.checklistItems ?? [])
  const [newChecklistTitle, setNewChecklistTitle] = useModalDraft(draftKey, 'newChecklistTitle', '')
  const [watching, setWatching] = useState(false)
  const titleTooLong = title.length > TASK_TITLE_MAX_LENGTH

  function submit(event) {
    event.preventDefault()
    if (isSaving) return
    const trimmedTitle = title.trim()
    if (!trimmedTitle || titleTooLong) return
    const savedChecklist = checklistItems.filter((item) => item.title.trim())
    const hasIncompleteStep = savedChecklist.some((item) => !item.completedAt && !item.completed)
    onSave({
      ...(task ?? {}),
      title: trimmedTitle,
      description: description.trim(),
      plannedDate: date,
      chunkId: chunkId ? Number(chunkId) : null,
      priority,
      goalId: goalId ? Number(goalId) : null,
      completedAt: hasIncompleteStep ? null : task?.completedAt,
      checklistItems: savedChecklist,
    })
  }

  return (
    <Modal eyebrow="A small step" title={task ? 'Make an adjustment.' : 'What would you like to do?'} mascot={<SproutMascot gaze={watching ? -1 : 0} />} onClose={onClose} className="max-w-3xl"
      footer={<div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onClose} disabled={isSaving} className="rounded-xl px-3 py-2 text-sm text-muted hover:bg-[var(--theme-tint)]">Discard draft</button>
        <button type="submit" form={formId} disabled={isSaving} className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--theme-on-primary)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"><Icon name="plus" size={16} />{isSaving ? 'Saving…' : task ? 'Save changes' : 'Add to my day'}</button>
      </div>}>
      <form id={formId} onSubmit={submit} className="mt-5" onFocus={(event) => {
        setWatching(event.target.name === 'title' || event.target.tagName === 'TEXTAREA')
      }} onBlur={() => setWatching(false)}>
        {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{error.message}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="min-w-0 space-y-4">
          <TextField
          label="Task"
          name="title"
          autoFocus
          required
          maxLength={TASK_TITLE_MAX_LENGTH}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Add a task to your day"
          hint={TASK_TITLE_HINT}
          error={titleTooLong ? `Use ${TASK_TITLE_MAX_LENGTH} characters or fewer. Move the extra details to the description.` : error?.errors?.title?.[0]}
        />
          <label className="block text-xs font-semibold text-[var(--theme-text)]">Description <span className="font-normal text-muted">(optional)</span>
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} placeholder="Anything that will help you start?" className="mt-2 w-full resize-y rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2.5 text-sm font-normal text-[var(--theme-text)] outline-none focus:border-[var(--theme-control-border)]" />
          </label>
          <section aria-label="Task checklist" className="rounded-xl border border-soft bg-[var(--theme-surface)] p-3 sm:p-4">
            <h3 className="m-0 text-xs font-semibold text-[var(--theme-text)]">Break this into steps <span className="font-normal text-muted">(optional)</span></h3>
            <div className="space-y-2 empty:hidden [&:not(:empty)]:mt-3">
              {checklistItems.map((item, index) => <div key={item.id ?? `new-${index}`} className="flex items-center gap-2">
                <TaskStepCheckbox checked={Boolean(item.completedAt ?? item.completed)} onChange={(event) => setChecklistItems((items) => items.map((current, currentIndex) => currentIndex === index ? { ...current, completedAt: event.target.checked ? new Date().toISOString() : null, completed: event.target.checked } : current))} aria-label={`Mark ${item.title} complete`} />
                <input value={item.title} maxLength={120} onChange={(event) => setChecklistItems((items) => items.map((current, currentIndex) => currentIndex === index ? { ...current, title: event.target.value } : current))}
                  className="min-w-0 flex-1 rounded-lg border border-soft bg-[var(--theme-surface)] px-2.5 py-2 text-xs outline-none focus:border-[var(--theme-control-border)]" aria-label={`Step ${index + 1}`} />
                <button type="button" onClick={() => setChecklistItems((items) => items.filter((_, currentIndex) => currentIndex !== index))} aria-label={`Remove step ${item.title}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-[var(--theme-tint)]"><Icon name="trash" size={14} /></button>
              </div>)}
            </div>
            <div className="mt-3 flex gap-2">
              <input value={newChecklistTitle} maxLength={120} onChange={(event) => setNewChecklistTitle(event.target.value)} onKeyDown={(event) => {
                if (event.key === 'Enter') { event.preventDefault(); const value = newChecklistTitle.trim(); if (value && checklistItems.length < 50) { setChecklistItems((items) => [...items, { title: value, completed: false }]); setNewChecklistTitle('') } }
              }} placeholder="Add a step" className="min-w-0 flex-1 rounded-lg border border-soft bg-[var(--theme-surface)] px-2.5 py-2 text-xs outline-none focus:border-[var(--theme-control-border)]" aria-label="New checklist step" />
              <button type="button" onClick={() => { const value = newChecklistTitle.trim(); if (value) { setChecklistItems((items) => [...items, { title: value, completed: false }]); setNewChecklistTitle('') } }} disabled={!newChecklistTitle.trim() || checklistItems.length >= 50} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-soft px-2.5 text-xs font-medium text-[var(--primary)] disabled:opacity-50"><Icon name="plus" size={13} />Add</button>
            </div>
          </section>
          </div>
          <div className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-[var(--theme-text)]">Part of your day
            <Select name="chunk_id" value={chunkId} onChange={(event) => setChunkId(event.target.value)} className="mt-2" aria-invalid={Boolean(error?.errors?.chunk_id)}>
              <option value="">Unassigned</option>{chunks.map((chunk) => <option key={chunk.id} value={chunk.id}>{chunk.name}</option>)}
            </Select>
          </label>
          <label className="block text-xs font-semibold text-[var(--theme-text)]">Priority
            <Select name="priority" value={priority} onChange={(event) => setPriority(event.target.value)} className="mt-2" aria-invalid={Boolean(error?.errors?.priority)}>
              <option value="low">Low</option><option value="medium">Usual</option><option value="high">Important</option>
            </Select>
          </label>
        </div>
        <GoalSelect value={goalId} onChange={(event) => setGoalId(event.target.value)} error={error?.errors?.goal_id?.[0]} />
        <TaskAiSuggestion
          task={{ id: task?.id, title, description, plannedDate: date, chunkId, priority, goalId }}
          chunks={chunks}
          isSaving={isSaving}
          draft
          onApply={(suggestion) => {
            if (Object.hasOwn(suggestion, 'chunk_id')) setChunkId(suggestion.chunk_id == null ? '' : String(suggestion.chunk_id))
            if (Object.hasOwn(suggestion, 'priority')) setPriority(suggestion.priority)
          }}
        />
          </div>
        </div>
      </form>
    </Modal>
  )
}
