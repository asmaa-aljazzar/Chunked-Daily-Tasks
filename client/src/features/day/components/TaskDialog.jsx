import UpgradeButton from '../../billing/UpgradeButton'
import { useI18n } from '../../locale/useI18n'
import { clearModalDraft, useModalDraft } from '../../../hooks/useModalDraft'
import { useId, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import Select from '../../../components/ui/Select'
import TextField from '../../../components/ui/TextField'
import SproutMascot from '../../../components/user/SproutMascot'
import {TASK_TITLE_MAX_LENGTH } from '../taskLimits'
import TaskAiSuggestion from './TaskAiSuggestion'
import GoalSelect from '../../goals/GoalSelect'
import TaskStepCheckbox from './TaskStepCheckbox'

export default function TaskDialog({ draftKey, chunks, date, task, initialChunkId, initialGoalId, onClose, onKeepDraft, onSave, isSaving = false, error, sidePanel = false }) {
  const { t } = useI18n()
  const formId = useId()
  const [title, setTitle] = useModalDraft(draftKey, 'title', task?.title ?? '')
  const [description, setDescription] = useModalDraft(draftKey, 'description', task?.description ?? '')
  const [chunkId, setChunkId] = useModalDraft(draftKey, 'chunkId', String(task ? (task.chunkId ?? '') : (initialChunkId ?? '')))
  const [priority, setPriority] = useModalDraft(draftKey, 'priority', task?.priority ?? 'medium')
  const [goalId, setGoalId] = useModalDraft(draftKey, 'goalId', String(task ? (task.goalId ?? '') : (initialGoalId ?? '')))
  const [checklistItems, setChecklistItems] = useModalDraft(draftKey, 'checklistItems', task?.checklistItems ?? [])
  const [newChecklistTitle, setNewChecklistTitle] = useModalDraft(draftKey, 'newChecklistTitle', '')
  const [watching, setWatching] = useState(false)
  const [closeConfirm, setCloseConfirm] = useState(false)
  const [titleError, setTitleError] = useState('')
  const [aiEnabled, setAiEnabled] = useModalDraft(draftKey, 'aiEnabled', false)
  const [includeJournal, setIncludeJournal] = useState(false)
  const premium = useSelector((state) => Boolean(state.auth.user?.is_premium))
  const draggedStep = useRef(null)
  const titleTooLong = title.length > TASK_TITLE_MAX_LENGTH
  const hasData = task ? Boolean(newChecklistTitle) || JSON.stringify([title, description, chunkId, priority, goalId, checklistItems]) !== JSON.stringify([task.title, task.description || '', String(task.chunkId ?? ''), task.priority || 'medium', String(task.goalId ?? ''), task.checklistItems || []]) : Boolean(title || description || checklistItems.length || newChecklistTitle)
  function requestClose() { if (isSaving) return; if (hasData) setCloseConfirm(true); else onClose() }
  function keepDraft() {
    if (onKeepDraft) { onKeepDraft(); return }
    const values = { title, description, chunkId, priority, goalId, checklistItems, newChecklistTitle, aiEnabled }
    onClose()
    if (draftKey) for (const [field, value] of Object.entries(values)) try { sessionStorage.setItem(`${draftKey}:${field}`, JSON.stringify(value)) } catch { /* Storage is optional. */ }
  }
  function moveStep(from, to) {
    if (from == null || from === to || to < 0 || to >= checklistItems.length) return
    setChecklistItems((items) => { const next = [...items]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next })
  }

  function submit(event) {
    event.preventDefault()
    if (isSaving) return
    const trimmedTitle = title.trim()
    if (!trimmedTitle || titleTooLong) { setTitleError(!trimmedTitle ? 'Enter a task title.' : t('Use {max} characters or fewer.', { max: TASK_TITLE_MAX_LENGTH })); return }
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
    <><Modal eyebrow={t("A small step")} title={task ? 'Edit task' : 'Add a task'} mascot={<SproutMascot gaze={watching ? -1 : 0} />} onClose={requestClose} rightInset={sidePanel ? 0 : undefined} className={sidePanel ? 'focus-media__drawer w-full! sm:max-w-xl!' : 'max-w-3xl'}
      titleAside={<button type="button" aria-label={t("Close task form")} disabled={isSaving} onClick={requestClose} className="grid size-9 place-items-center rounded-full hover:bg-[var(--theme-tint)]"><Icon name="close" size={17} /></button>}
      footer={<div className="flex flex-wrap items-center justify-end gap-3">
        <button type="submit" form={formId} disabled={isSaving} className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--theme-on-primary)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"><Icon name="plus" size={16} />{t(isSaving ? 'Saving…' : task ? 'Save changes' : 'Add to my day')}</button>
      </div>}>
      <form id={formId} onSubmit={submit} className="mt-5" onFocus={(event) => {
        setWatching(event.target.name === 'title' || event.target.tagName === 'TEXTAREA')
      }} onBlur={() => setWatching(false)}>
        {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{t(error.message)}</p>}
        <div className={`grid gap-5 ${sidePanel ? '' : 'sm:grid-cols-2'}`}>
          <div className="min-w-0 space-y-4">
          <TextField
          label={t("Task")}
          name="title"
          autoFocus
          required
          maxLength={TASK_TITLE_MAX_LENGTH}
          value={title}
          onChange={(event) => { setTitle(event.target.value); setTitleError('') }}
          placeholder={t("Add a task to your day")}
          error={titleError || (titleTooLong ? t('Use {max} characters or fewer. Move the extra details to the description.', { max: TASK_TITLE_MAX_LENGTH }) : error?.errors?.title?.[0])}
        />
          <label className="block text-xs font-semibold text-[var(--theme-text)]">{t("Description")}<span className="font-normal text-muted">{t("(optional)")}</span>
          <textarea dir="auto" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} placeholder={t("Anything that will help you start?")} className="mt-2 w-full resize-y rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2.5 text-sm font-normal text-[var(--theme-text)] outline-none focus:border-[var(--theme-control-border)]" />
          </label>
          <section aria-label={t("Task checklist")} className="rounded-xl border border-soft bg-[var(--theme-surface)] p-3 sm:p-4">
            <h3 className="m-0 text-xs font-semibold text-[var(--theme-text)]">{t("Break this into steps")}<span className="font-normal text-muted">{t("(optional)")}</span></h3>
            <div className="max-h-52 space-y-2 overflow-y-auto pe-1 empty:hidden [&:not(:empty)]:mt-3">
              {checklistItems.map((item, index) => <div key={item.id ?? `new-${index}`} data-reorder-row="" className="flex items-center gap-2" onDragOver={(event) => { if (draggedStep.current !== null) event.preventDefault() }} onDrop={(event) => { event.preventDefault(); moveStep(draggedStep.current, index); draggedStep.current = null }}>
                <button type="button" draggable disabled={isSaving} aria-label={`Move step ${index + 1}; use arrow keys or drag`} className="shrink-0 cursor-grab text-muted" onDragStart={(event) => { draggedStep.current = index; event.dataTransfer.setData('text/plain', `step:${index}`); event.dataTransfer.setDragImage(event.currentTarget.parentElement, 12, 12) }} onDragEnd={() => { draggedStep.current = null }} onKeyDown={(event) => { if (['ArrowUp', 'ArrowDown'].includes(event.key)) { event.preventDefault(); moveStep(index, index + (event.key === 'ArrowUp' ? -1 : 1)) } }}><Icon name="move" size={14} /></button>
                <TaskStepCheckbox checked={Boolean(item.completedAt ?? item.completed)} onChange={(event) => setChecklistItems((items) => items.map((current, currentIndex) => currentIndex === index ? { ...current, completedAt: event.target.checked ? new Date().toISOString() : null, completed: event.target.checked } : current))} aria-label={`Mark ${item.title} complete`} />
                <input value={item.title} maxLength={120} onChange={(event) => setChecklistItems((items) => items.map((current, currentIndex) => currentIndex === index ? { ...current, title: event.target.value } : current))}
                  className="min-w-0 flex-1 rounded-lg border border-soft bg-[var(--theme-surface)] px-2.5 py-2 text-xs outline-none focus:border-[var(--theme-control-border)]" aria-label={`Step ${index + 1}`} />
                <button type="button" onClick={() => setChecklistItems((items) => items.filter((_, currentIndex) => currentIndex !== index))} aria-label={`Remove step ${item.title}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-[var(--theme-tint)]"><Icon name="trash" size={14} /></button>
              </div>)}
            </div>
            <div className="mt-3 flex gap-2">
              <input value={newChecklistTitle} maxLength={120} onChange={(event) => setNewChecklistTitle(event.target.value)} onKeyDown={(event) => {
                if (event.key === 'Enter') { event.preventDefault(); const value = newChecklistTitle.trim(); if (value && checklistItems.length < 50) { setChecklistItems((items) => [...items, { title: value, completed: false }]); setNewChecklistTitle('') } }
              }} placeholder={t("Add a step")} className="min-w-0 flex-1 rounded-lg border border-soft bg-[var(--theme-surface)] px-2.5 py-2 text-xs outline-none focus:border-[var(--theme-control-border)]" aria-label={t("New checklist step")} />
              <button type="button" onClick={() => { const value = newChecklistTitle.trim(); if (value) { setChecklistItems((items) => [...items, { title: value, completed: false }]); setNewChecklistTitle('') } }} disabled={!newChecklistTitle.trim() || checklistItems.length >= 50} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-soft px-2.5 text-xs font-medium text-[var(--primary)] disabled:opacity-50"><Icon name="plus" size={13} />{t("Add")}</button>
            </div>
          </section>
          </div>
          <div className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-[var(--theme-text)]">Part of your day
            <Select name="chunk_id" value={chunkId} onChange={(event) => setChunkId(event.target.value)} className="mt-2" aria-invalid={Boolean(error?.errors?.chunk_id)}>
              <option value="">{t("Unassigned")}</option>{chunks.map((chunk) => <option key={chunk.id} value={chunk.id}>{chunk.displayName ?? chunk.name}</option>)}
            </Select>
          </label>
          <label className="block text-xs font-semibold text-[var(--theme-text)]">{t("Priority")}<Select name="priority" value={priority} onChange={(event) => setPriority(event.target.value)} className="mt-2" aria-invalid={Boolean(error?.errors?.priority)}>
              <option value="low">{t("Low")}</option><option value="medium">{t("Usual")}</option><option value="high">{t("Important")}</option>
            </Select>
          </label>
        </div>
        <GoalSelect value={goalId} onChange={(event) => setGoalId(event.target.value)} error={error?.errors?.goal_id?.[0]} />
        <label className="flex items-center gap-2 rounded-xl bg-[var(--theme-tint)] p-3 text-xs"><span className="flex-1 font-semibold">♛ Make AI suggest</span><input type="checkbox" role="switch" checked={premium && aiEnabled} disabled={!premium} onChange={(event) => setAiEnabled(event.target.checked)} /></label>
        {!premium && <UpgradeButton feature="AI task suggestions" />}
        {premium && aiEnabled && <label className="flex items-start gap-2 text-xs text-muted"><input type="checkbox" checked={includeJournal} onChange={(event) => setIncludeJournal(event.target.checked)} />{t("Include recent reflection notes in this AI request")}</label>}
        {premium && aiEnabled && <TaskAiSuggestion
          task={{ id: task?.id, title, description, plannedDate: date, chunkId, priority, goalId, includeJournal }}
          chunks={chunks}
          isSaving={isSaving}
          draft
          onApply={(suggestion) => {
            if (Object.hasOwn(suggestion, 'chunk_id')) setChunkId(suggestion.chunk_id == null ? '' : String(suggestion.chunk_id))
            if (Object.hasOwn(suggestion, 'priority')) setPriority(suggestion.priority)
          }}
        />}
          </div>
        </div>
      </form>
    </Modal>
    {closeConfirm && <Modal title={t("Close this task?")} mascot={null} className="max-w-md" onClose={() => setCloseConfirm(false)}><p className="mt-3 text-sm">{t("Keep editing, save the form as a draft, or discard your changes.")}</p><div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="focus-room__secondary" onClick={() => setCloseConfirm(false)}>{t("Keep editing")}</button><button type="button" className="focus-room__secondary" onClick={keepDraft}>{t("Keep draft")}</button><button type="button" className="focus-room__primary" onClick={() => { clearModalDraft(draftKey); onClose() }}>{t("Discard")}</button></div></Modal>}
    </>
  )
}
