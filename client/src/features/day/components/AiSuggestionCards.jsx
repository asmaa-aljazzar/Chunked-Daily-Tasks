import { useI18n } from '../../locale/useI18n'
import { useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import Icon from '../../../components/ui/Icon'
import { saveDayTask } from '../daySlice'
import { TASK_TITLE_MAX_LENGTH } from '../taskLimits'

const priorityLabels = { low: 'Low', medium: 'Usual', high: 'Important' }
const normalize = (value) => String(value ?? '').trim().toLowerCase()
const stepTitle = (step) => step.trim().slice(0, TASK_TITLE_MAX_LENGTH)

function Recommendation({ label, value, reason, same, onApply, disabled }) {
  const { t } = useI18n()
  return <div className="min-w-0 rounded-xl border border-[var(--theme-tint-strong)] bg-[var(--theme-surface)] p-3">
    <h4 className="m-0 text-[11px] font-medium text-muted">{label}</h4>
    <p className="mb-0 mt-1 text-sm font-semibold text-[var(--theme-text)]">{value}</p>
    <details className="mt-2 text-[11px] text-muted"><summary className="w-fit cursor-pointer">{t(t("Why this?"))}</summary><p className="mt-2">{reason}</p></details>
    {same ? <p className="mb-0 mt-3 text-[11px] text-[var(--primary)]">{t("Already selected")}</p> : onApply && <button type="button" onClick={onApply} disabled={disabled} className="mt-3 min-h-10 rounded-lg border border-[var(--theme-control-border)] px-3 text-xs font-semibold text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{t('Use {label}', { label })}</button>}
  </div>
}

export default function AiSuggestionCards({ suggestion, chunkName, history, task, onApply, isSaving, draft }) {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const { tasks, mutationStatus } = useSelector((state) => state.day)
  const [creating, setCreating] = useState(null)
  const [error, setError] = useState(null)
  const lock = useRef(false)
  const saving = isSaving || mutationStatus === 'loading'
  const sameChunk = String(task.chunkId ?? '') === String(suggestion.chunk_id ?? '')
  const samePriority = task.priority === suggestion.priority
  const exists = (step) => tasks.some((item) => item.plannedDate === task.plannedDate && normalize(item.title) === normalize(stepTitle(step)))

  async function createStep(step, index) {
    if (lock.current || saving || exists(step)) return
    lock.current = true
    setCreating(index)
    setError(null)
    try {
      const result = await dispatch(saveDayTask({ title: stepTitle(step), description: step.length > TASK_TITLE_MAX_LENGTH ? step : '', plannedDate: task.plannedDate, chunkId: suggestion.chunk_id, priority: suggestion.priority, goalId: task.goalId || null }))
      if (saveDayTask.rejected.match(result)) setError(result.payload?.message ?? 'Could not create this task. Try again.')
    } finally {
      lock.current = false
      setCreating(null)
    }
  }

  return <div className="mt-4 space-y-3 text-xs leading-5">
    <section className="rounded-xl border border-[var(--theme-tint-strong)] bg-[var(--theme-surface)] p-4">
      <h4 className="m-0 text-sm font-semibold text-[var(--theme-ink)]">{t("A possible plan")}</h4>
      <p className="mb-0 mt-2 text-muted">{suggestion.summary}</p>
      <div className="mt-3 grid gap-3 @sm:grid-cols-2">
        <Recommendation label={t("Chunk")} value={chunkName} reason={suggestion.chunk_reason} same={sameChunk} onApply={onApply ? () => onApply({ chunk_id: suggestion.chunk_id }) : undefined} disabled={saving} />
        <Recommendation label={t("Priority")} value={t(priorityLabels[suggestion.priority])} reason={suggestion.priority_reason} same={samePriority} onApply={onApply ? () => onApply({ priority: suggestion.priority }) : undefined} disabled={saving} />
      </div>
      {onApply && !(sameChunk && samePriority) && <button type="button" onClick={() => onApply({ chunk_id: suggestion.chunk_id, priority: suggestion.priority })} disabled={saving} className="mt-3 min-h-11 w-full rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)] disabled:opacity-50">{t(saving ? 'Saving…' : 'Apply suggestions')}</button>}
      {draft && <p className="mb-0 mt-2 text-[10px] text-muted">{t("Updates your draft. Save when ready.")}</p>}
    </section>
    <section className="rounded-xl border border-[var(--theme-tint-strong)] bg-[var(--theme-surface)] p-4">
      <h4 className="m-0 flex items-center gap-2 text-xs font-semibold text-[var(--theme-ink)]"><Icon name="sliders" size={15} />{t(suggestion.workload_level === 'uncertain' ? 'Still learning your routine' : suggestion.workload_level === 'busy' ? 'Consider a lighter plan' : 'Your plan looks manageable')}</h4>
      <p className="mb-0 mt-1 text-[11px] text-muted">{t(suggestion.workload_level === 'uncertain' ? 'There is not enough history to estimate your workload yet.' : suggestion.workload_advice)}</p>
      {normalize(suggestion.best_time) !== normalize(chunkName) && <div className="mt-3 border-t border-soft pt-3"><h4 className="m-0 text-xs font-semibold text-[var(--theme-ink)]">Time to try: {suggestion.best_time}</h4><p className="mb-0 mt-1 text-[11px] text-muted">{t(suggestion.time_evidence === 'history' ? suggestion.time_reason : 'A starting point while we learn your routine.')}</p></div>}
    </section>
    {suggestion.next_steps?.length > 0 && <section aria-label={t("Suggested next steps")} className="rounded-xl border border-[var(--theme-tint-strong)] bg-[var(--theme-surface)] p-4">
      <h4 className="m-0 text-sm font-semibold text-[var(--theme-ink)]">{t("Suggested task split")}</h4>
      <p className="mb-0 mt-1 text-[11px] text-muted">Create only what you need. Each task saves immediately to {task.plannedDate}, in {chunkName}.</p>
      <ol className="m-0 mt-3 list-none space-y-2 p-0">{suggestion.next_steps.map((step, index) => {
        const added = exists(step)
        return <li key={`${index}-${step}`} className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--theme-tint)] p-3">
          <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--theme-tint)] text-[10px] text-[var(--primary)]">{index + 1}</span>
          <span className="min-w-0 flex-1 basis-32 text-xs text-[var(--theme-text)]">{step}</span>
          <button type="button" onClick={() => createStep(step, index)} disabled={saving || added || creating !== null} aria-label={added ? `Already in your day: ${step}` : `Add task to day: ${step}`} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--theme-control-border)] bg-[var(--theme-surface)] px-3 py-2 text-[11px] font-semibold text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] disabled:opacity-60"><Icon name={added ? 'check' : 'plus'} size={14} />{t(added ? 'In your day' : creating === index ? 'Adding…' : 'Add to day')}</button>
        </li>
      })}</ol>
      <p role="status" className="sr-only">{suggestion.next_steps.filter(exists).length} suggested steps are in your day.</p>
      {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{t(error)}</p>}
    </section>}
    <details className="px-1 text-[10px] text-muted"><summary className="w-fit cursor-pointer">{t(t("What informed this suggestion?"))}</summary><p className="mt-2">{t('{tasks} recent completions and {sessions} focus sessions. Times use {timezone}.', { tasks: history?.completed_tasks ?? 0, sessions: history?.focus_sessions ?? 0, timezone: history?.timezone ?? t('your timezone') })}</p><p className="mt-1">{suggestion.time_reason}</p></details>
  </div>
}
