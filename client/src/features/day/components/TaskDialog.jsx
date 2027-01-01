import { hasPremiumFeatureAccess } from '../../billing/featureAccess'
import UpgradeButton from '../../billing/UpgradeButton'
import { useI18n } from '../../locale/useI18n'
import { clearModalDraft, useModalDraft } from '../../../hooks/useModalDraft'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import Icon from '../../../components/ui/Icon'
import Modal from '../../../components/ui/Modal'
import Select from '../../../components/ui/Select'
import TextField from '../../../components/ui/TextField'
import SproutMascot from '../../../components/user/SproutMascot'
import {TASK_TITLE_MAX_LENGTH } from '../taskLimits'
import TaskAiSuggestion from './TaskAiSuggestion'
import { readTaskAiPreference, writeTaskAiPreference } from '../taskAiPreference'
import GoalSelect from '../../goals/GoalSelect'
import TaskStepCheckbox from './TaskStepCheckbox'

export default function TaskDialog({ draftKey, chunks, date, task, initialChunkId, initialGoalId, onClose, onKeepDraft, onSave, isSaving = false, error }) {
  const {t:uiT} = useI18n()

  const { t, direction } = useI18n()
  const formId = useId()
  const suggestionId = useId()
  const [title, setTitle] = useModalDraft(draftKey, 'title', task?.title ?? '')
  const [description, setDescription] = useModalDraft(draftKey, 'description', task?.description ?? '')
  const [chunkId, setChunkId] = useModalDraft(draftKey, 'chunkId', String(task ? (task.chunkId ?? '') : (initialChunkId ?? '')))
  const [estimatedMinutes, setEstimatedMinutes] = useModalDraft(draftKey, 'estimatedMinutes', String(task?.estimatedMinutes ?? ''))
  const [priority, setPriority] = useModalDraft(draftKey, 'priority', task?.priority ?? 'medium')
  const [goalId, setGoalId] = useModalDraft(draftKey, 'goalId', String(task ? (task.goalId ?? '') : (initialGoalId ?? '')))
  const [checklistItems, setChecklistItems] = useModalDraft(draftKey, 'checklistItems', task?.checklistItems ?? [])
  const [newChecklistTitle, setNewChecklistTitle] = useModalDraft(draftKey, 'newChecklistTitle', '')
  const [watching, setWatching] = useState(false)
  const [closeConfirm, setCloseConfirm] = useState(false)
  const [titleError, setTitleError] = useState('')
  const userId = useSelector((state) => state.auth.user?.id)
  const premium = useSelector((state) => hasPremiumFeatureAccess(state.auth.user))
  const [aiEnabled, setAiEnabled] = useState(() => {
    try {
      const legacy = Boolean(draftKey && sessionStorage.getItem(draftKey + ':aiEnabled') === 'true')
      return readTaskAiPreference(localStorage, userId, legacy)
    } catch { return false }
  })
  const [mobilePane, setMobilePane] = useState('task')
  const showAi = premium && aiEnabled
  useEffect(() => {
    if (premium) {
      try { writeTaskAiPreference(localStorage, userId, aiEnabled) } catch { /* Storage is optional. */ }
    }
  }, [premium, userId, aiEnabled])
  function toggleAi() {
    setAiEnabled((enabled) => !enabled)
    setMobilePane('task')
  }
  const aiTask = useMemo(() => ({ id: task?.id, title, description, plannedDate: date, chunkId, priority, goalId, estimatedMinutes: estimatedMinutes === '' ? null : Number(estimatedMinutes) }), [task?.id, title, description, date, chunkId, priority, goalId, estimatedMinutes])
  const draggedStep = useRef(null)
  const titleTooLong = title.length > TASK_TITLE_MAX_LENGTH
  const hasData = task ? Boolean(newChecklistTitle) || JSON.stringify([title, description, chunkId, priority, goalId, checklistItems, estimatedMinutes]) !== JSON.stringify([task.title, task.description || '', String(task.chunkId ?? ''), task.priority || 'medium', String(task.goalId ?? ''), task.checklistItems || [], String(task.estimatedMinutes ?? '')]) : Boolean(title || description || checklistItems.length || newChecklistTitle || estimatedMinutes)
  function requestClose() { if (isSaving) return; if (hasData) setCloseConfirm(true); else onClose() }
  function keepDraft() {
    if (onKeepDraft) { onKeepDraft(); return }
    const values = { title, description, chunkId, priority, goalId, checklistItems, newChecklistTitle, estimatedMinutes }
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
      estimatedMinutes: estimatedMinutes === '' ? null : Number(estimatedMinutes),
      goalId: goalId ? Number(goalId) : null,
      completedAt: hasIncompleteStep ? null : task?.completedAt,
      checklistItems: savedChecklist,
    })
  }

  return (
    <><Modal eyebrow={t("A small step")} title={task ? uiT("Edit task") : uiT("Add a task")} mascot={<SproutMascot gaze={watching ? -1 : 0} />} onClose={requestClose}
      className={showAi ? 'h-[min(780px,calc(100dvh-2rem))] max-w-6xl' : 'max-w-3xl'}
      contentClassName={showAi ? 'flex flex-col overflow-hidden!' : ''}
      titleAside={<div className="flex flex-wrap items-center justify-end gap-2">
        {premium ? <button type="button" role="switch" aria-checked={aiEnabled} aria-controls={showAi ? suggestionId : undefined} aria-label={t('Make AI suggest')}
          onClick={toggleAi} disabled={isSaving} className="flex min-h-10 items-center gap-2 rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2 text-xs font-semibold text-[var(--theme-text)] hover:bg-[var(--theme-tint)] disabled:opacity-50">
          <Icon name="sparkle" size={15} className="text-[var(--primary)]" />{t('AI suggestions')}
          <span aria-hidden="true" className={`relative h-5 w-9 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${showAi ? 'bg-[var(--primary)]' : 'bg-[var(--theme-track)]'}`}><span className={`absolute start-0.5 top-0.5 size-4 rounded-full bg-[var(--theme-surface)] shadow-sm transition-transform motion-reduce:transition-none ${showAi ? 'translate-x-4 rtl:-translate-x-4' : ''}`} /></span>
        </button> : <UpgradeButton feature="AI task suggestions" className="min-h-10 border border-soft" />}
        <button type="button" aria-label={t("Close task form")} disabled={isSaving} onClick={requestClose} className="grid size-9 place-items-center rounded-full hover:bg-[var(--theme-tint)]"><Icon name="close" size={17} /></button>
      </div>}
      footer={<div className="flex flex-wrap items-center justify-end gap-3">
        {showAi && mobilePane === 'ai' && <button type="button" onClick={() => setMobilePane('task')} className="min-h-10 rounded-xl border border-soft px-4 py-2 text-xs font-semibold lg:hidden">{t('Back to task')}</button>}
        <button type="submit" form={formId} disabled={isSaving} className={`items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-[var(--theme-on-primary)] transition-transform hover:-translate-y-0.5 disabled:opacity-60 ${showAi && mobilePane === 'ai' ? 'hidden lg:inline-flex' : 'inline-flex'}`}><Icon name="plus" size={16} />{t(isSaving ? 'Saving…' : task ? 'Save changes' : 'Add to my day')}</button>
      </div>}>
      {showAi && <div className="mt-3 flex shrink-0 gap-1 rounded-xl bg-[var(--theme-tint)] p-1 lg:hidden" role="group" aria-label={t('Task workspace')}>
        {[['task', 'Task'], ['ai', 'AI suggestions']].map(([key, label]) => <button type="button" key={key} aria-pressed={mobilePane === key} onClick={() => setMobilePane(key)} className={`min-h-10 flex-1 rounded-lg px-3 text-xs font-semibold ${mobilePane === key ? 'bg-[var(--theme-surface)] text-[var(--primary)] shadow-sm' : 'text-muted'}`}>{t(label)}</button>)}
      </div>}
      <div dir={showAi ? 'ltr' : undefined} className={showAi ? 'mt-4 grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''}>
        {showAi && <aside id={suggestionId} dir={direction} aria-label={t('AI suggestions')} className={`ai-suggestions-panel min-w-0 min-h-0 overflow-y-auto overscroll-contain rounded-2xl border border-soft bg-[var(--theme-tint)] p-3 sm:p-4 ${mobilePane === 'ai' ? 'block' : 'hidden lg:block'}`}>
          <TaskAiSuggestion task={aiTask} chunks={chunks} isSaving={isSaving} draft panel
            onApply={(suggestion) => {
              if (Object.hasOwn(suggestion, 'chunk_id')) setChunkId(suggestion.chunk_id == null ? '' : String(suggestion.chunk_id))
              if (Object.hasOwn(suggestion, 'priority')) setPriority(suggestion.priority)
              if (Object.hasOwn(suggestion, 'estimated_minutes')) setEstimatedMinutes(String(suggestion.estimated_minutes))
            }} />
        </aside>}
      <form dir={showAi ? direction : undefined} id={formId} onSubmit={submit} className={showAi ? `min-h-0 min-w-0 overflow-y-auto overscroll-contain [scrollbar-width:thin] ps-1 pe-2 ${mobilePane === 'task' ? 'block' : 'hidden lg:block'}` : 'mt-5'} onFocus={(event) => {
        setWatching(event.target.name === 'title' || event.target.tagName === 'TEXTAREA')
      }} onBlur={() => setWatching(false)}>
        {error && <p role="alert" className="text-sm text-[var(--theme-danger)]">{t(error.message)}</p>}
        <div className={`grid gap-5 ${showAi ? '' : 'sm:grid-cols-2'}`}>
          <div className="min-w-0 space-y-4">
          <TextField
          label={t("Task")}
          name="title"
          data-modal-autofocus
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

          </div>
          <div className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-[var(--theme-text)]">{t("Part of your day")}
            <Select name="chunk_id" value={chunkId} onChange={(event) => setChunkId(event.target.value)} className="mt-2" aria-invalid={Boolean(error?.errors?.chunk_id)}>
              <option value="">{t("Unassigned")}</option>{chunks.map((chunk) => <option key={chunk.id} value={chunk.id}>{chunk.displayName ?? chunk.name}</option>)}
            </Select>
          </label>
          <label className="block text-xs font-semibold text-[var(--theme-text)]">{t("Priority")}<Select name="priority" value={priority} onChange={(event) => setPriority(event.target.value)} className="mt-2" aria-invalid={Boolean(error?.errors?.priority)}>
              <option value="low">{t("Low")}</option><option value="medium">{t("Usual")}</option><option value="high">{t("Important")}</option>
            </Select>
          </label>
        </div>
        <label className="block text-xs font-semibold text-[var(--theme-text)]">{t('Estimated effort')} <span className="font-normal text-muted">{t('(optional)')}</span><input type="number" min="1" max="1440" step="1" inputMode="numeric" value={estimatedMinutes} onChange={event=>setEstimatedMinutes(event.target.value)} placeholder={t('Minutes')} className="mt-2 min-h-10 w-full rounded-xl border border-soft bg-[var(--theme-surface)] px-3 text-sm font-normal text-[var(--theme-text)]" /></label>
        <GoalSelect value={goalId} onChange={(event) => setGoalId(event.target.value)} error={error?.errors?.goal_id?.[0]} />
          <section aria-label={t("Task checklist")} className="rounded-xl border border-soft bg-[var(--theme-surface)] p-3 sm:p-4">
            <h3 className="m-0 text-xs font-semibold text-[var(--theme-text)]">{t("Break this into steps")}<span className="font-normal text-muted">{t("(optional)")}</span></h3>
            <div className="max-h-52 space-y-2 overflow-y-auto pe-1 empty:hidden [&:not(:empty)]:mt-3">
              {checklistItems.map((item, index) => <div key={item.id ?? `new-${index}`} data-reorder-row="" className="flex items-center gap-2" onDragOver={(event) => { if (draggedStep.current !== null) event.preventDefault() }} onDrop={(event) => { event.preventDefault(); moveStep(draggedStep.current, index); draggedStep.current = null }}>
                <button type="button" draggable disabled={isSaving} aria-label={uiT("Move step {value1}; use arrow keys or drag", {value1: index + 1})} className="shrink-0 cursor-grab text-muted" onDragStart={(event) => { draggedStep.current = index; event.dataTransfer.setData('text/plain', `step:${index}`); event.dataTransfer.setDragImage(event.currentTarget.parentElement, 12, 12) }} onDragEnd={() => { draggedStep.current = null }} onKeyDown={(event) => { if (['ArrowUp', 'ArrowDown'].includes(event.key)) { event.preventDefault(); moveStep(index, index + (event.key === 'ArrowUp' ? -1 : 1)) } }}><Icon name="move" size={14} /></button>
                <TaskStepCheckbox checked={Boolean(item.completedAt ?? item.completed)} onChange={(event) => setChecklistItems((items) => items.map((current, currentIndex) => currentIndex === index ? { ...current, completedAt: event.target.checked ? new Date().toISOString() : null, completed: event.target.checked } : current))} aria-label={uiT("Mark {value1} complete", {value1: item.title})} />
                <input value={item.title} maxLength={120} onChange={(event) => setChecklistItems((items) => items.map((current, currentIndex) => currentIndex === index ? { ...current, title: event.target.value } : current))}
                  className="min-w-0 flex-1 rounded-lg border border-soft bg-[var(--theme-surface)] px-2.5 py-2 text-xs outline-none focus:border-[var(--theme-control-border)]" aria-label={uiT("Step {value1}", {value1: index + 1})} />
                <button type="button" onClick={() => setChecklistItems((items) => items.filter((_, currentIndex) => currentIndex !== index))} aria-label={uiT("Remove step {value1}", {value1: item.title})} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-[var(--theme-tint)]"><Icon name="trash" size={14} /></button>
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
        </div>
      </form>
      </div>
    </Modal>
    {closeConfirm && <Modal title={t("Close this task?")} mascot={null} className="max-w-md" onClose={() => setCloseConfirm(false)}><p className="mt-3 text-sm">{t("Keep editing, save the form as a draft, or discard your changes.")}</p><div className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" className="focus-room__secondary" onClick={() => setCloseConfirm(false)}>{t("Keep editing")}</button><button type="button" className="focus-room__secondary" onClick={keepDraft}>{t("Keep draft")}</button><button type="button" className="focus-room__primary" onClick={() => { clearModalDraft(draftKey); onClose() }}>{t("Discard")}</button></div></Modal>}
    </>
  )
}
