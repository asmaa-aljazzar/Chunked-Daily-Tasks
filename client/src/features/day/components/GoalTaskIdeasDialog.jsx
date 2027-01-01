import { useI18n } from '../../locale/useI18n'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useDispatch, useSelector } from 'react-redux'
import api from '../../../api'
import Modal from '../../../components/ui/Modal'
import Icon from '../../../components/ui/Icon'
import GoalSelect from '../../goals/GoalSelect'
import { saveDayTask } from '../../../store/slices/daySlice.js'
import TaskStepCheckbox from './TaskStepCheckbox'

const normalize = (value) => value.trim().toLowerCase()
const priorityLabel = { low: 'Low', medium: 'Usual', high: 'Important' }
const priorityCard = {
  low: 'border-[var(--theme-control-border)] bg-[var(--theme-tint)] text-[var(--theme-ink)]',
  medium: 'border-[var(--theme-control-border)] bg-[var(--theme-tint-strong)] text-[var(--theme-ink)]',
  high: 'border-[var(--primary)] bg-[var(--theme-accent-tint)] text-[var(--theme-ink)]',
}

function Why({ label, children }) {
  const { t } = useI18n()

  if (!children) return null
  return <details className="mt-1 min-w-0 text-[11px] text-muted">
    <summary className="w-fit cursor-pointer font-medium text-[var(--theme-ink)]" aria-label={label}>{t(t("See why?"))}</summary>
    <p className="mb-0 mt-1 leading-relaxed [overflow-wrap:anywhere]">{children}</p>
  </details>
}

export default function GoalTaskIdeasDialog({ date, chunk, initialGoalId, onClose }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const { tasks, mutationStatus } = useSelector((state) => state.day)
  const { items: goals } = useSelector((state) => state.goals)
  const usage = useSelector((state) => state.aiUsage.usage)
  const [goalId, setGoalId] = useState(String(initialGoalId ?? ''))
  const [workText, setWorkText] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState([])
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState(null)
  const requestRef = useRef(null)
  const createLock = useRef(false)
  const goal = goals.find((item) => String(item.id) === goalId)
  const saving = mutationStatus === 'loading'
  const exists = (idea) => tasks.some((task) => task.plannedDate === date && normalize(task.title) === normalize(idea.title))
  useEffect(() => () => requestRef.current?.abort(), [])

  function changeGoal(event) {
    requestRef.current?.abort()
    requestRef.current = null
    setGoalId(event.target.value)
    setResult(null)
    setError(null)
    setLoading(false)
  }

  async function suggest() {
    if (loading || saving || usage?.remaining === 0) return
    const controller = new AbortController()
    requestRef.current = controller
    setLoading(true)
    setResult(null)
    setSelected([])
    setError(null)
    try {
      const { data } = await api.post('/api/tasks/ideas', { goal_id: goalId ? Number(goalId) : null, planned_date: date, chunk_id: chunk?.id ?? null, work_text: workText.trim() }, { signal: controller.signal, timeout: 45000 })
      if (!controller.signal.aborted) {
        setResult(data)
        setSelected(data.suggestions.map((idea, index) => exists(idea) ? null : index).filter((index) => index !== null))
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause.response?.data?.message ?? 'Could not get suggestions. Try again.')
    } finally {
      if (requestRef.current === controller) { requestRef.current = null; setLoading(false) }
    }
  }

  function toggleSelected(index) {
    setSelected((current) => current.includes(index) ? current.filter((value) => value !== index) : [...current, index])
  }

  async function createSelected() {
    if (createLock.current || saving || !result || selected.length === 0) return
    createLock.current = true
    setCreating(true)
    setError(null)
    const completedIndices = []
    try {
      for (const index of selected) {
        const idea = result.suggestions[index]
        if (!idea || exists(idea)) continue
        const action = await dispatch(saveDayTask({ title: idea.title, description: idea.description ?? '', goalId: idea.goal_id, plannedDate: idea.planned_date, chunkId: idea.chunk_id, priority: idea.priority, estimatedMinutes: idea.estimated_minutes ?? null }))
        if (saveDayTask.rejected.match(action)) {
          setError(action.payload?.message ?? 'Some tasks could not be created. Try again.')
          setSelected((current) => current.filter((index) => !completedIndices.includes(index)))
          return
        }
        completedIndices.push(index)
      }
      onClose()
    } finally { createLock.current = false; setCreating(false) }
  }

  const requestFields = <>
    <label className="mt-4 block text-xs font-semibold text-[var(--theme-text)]">{uiT("What do you have to work on?")}<textarea dir="auto" value={workText} onChange={(event) => setWorkText(event.target.value)} maxLength={4000} rows={4} disabled={loading || creating}
        placeholder={t("For example: Prepare for the team review by gathering the latest numbers, checking the draft, and making a short presentation.")}
        className="mt-2 w-full resize-y rounded-xl border border-soft bg-[var(--theme-surface)] px-3 py-2.5 text-sm font-normal text-[var(--theme-text)] outline-none focus:border-[var(--theme-control-border)] disabled:opacity-60" />
    </label>
    <div className="mt-4"><GoalSelect value={goalId} onChange={changeGoal} emptyLabel={uiT("Use my tasks and history")} disabled={saving || creating} /></div>
    {goal?.description && <p className="mt-3 rounded-xl bg-[var(--theme-tint)] p-3 text-xs text-muted">{goal.description}</p>}
    <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-[var(--primary)]"><span className="rounded-full bg-[var(--theme-tint)] px-3 py-1.5">{date}</span><span className="rounded-full bg-[var(--theme-tint)] px-3 py-1.5">{chunk?.displayName ?? chunk?.name ?? t('Unassigned')}</span>{usage && <span className="rounded-full bg-[var(--theme-tint)] px-3 py-1.5">{t('{remaining}/{limit} AI requests left today', { remaining: usage.remaining, limit: usage.limit })}</span>}</div>
    <button type="button" onClick={suggest} disabled={loading || saving || creating || workText.trim().length < 10 || usage?.remaining === 0} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-3 text-xs font-semibold text-[var(--theme-on-primary)] hover:bg-[var(--theme-ink)] disabled:opacity-50"><Icon name="compass" size={15} />{t(loading ? 'Breaking work into steps…' : result ? 'Suggest other tasks' : 'Suggest tasks')}</button>
    {workText.trim().length > 0 && workText.trim().length < 10 && <p className="mt-2 text-xs text-muted">{t("Add a little more detail to get useful suggestions.")}</p>}
    {usage?.remaining === 0 && <p className="mt-2 text-xs text-muted">{t("You have used today's AI requests. You can still create tasks yourself.")}</p>}
  </>

  return <Modal title={result ? uiT("Suggested tasks") : uiT("Suggest tasks")} titleClassName="m-0 text-xl font-semibold" onClose={() => { if (!saving && !creating) onClose() }} className="max-w-3xl">
    {result ? <details className="mt-2 text-xs text-muted">
      <summary className="w-fit cursor-pointer font-medium text-[var(--theme-ink)]">{t("Edit request")}</summary>
      {requestFields}
    </details> : requestFields}
    {loading && <p role="status" className="mt-3 text-xs text-muted">{uiT("Looking at your tasks, recent progress")}{goal ? uiT(", and selected goal") : ''}…</p>}
    {error && <p role="alert" className="mt-3 text-xs text-[var(--theme-danger)]">{t(error)}</p>}
    {result && <section aria-label={t("Task ideas")} className="mt-3 space-y-2">
      {result.suggestions.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => {
          const eligible = result.suggestions.map((idea, index) => exists(idea) ? null : index).filter((index) => index !== null)
          setSelected(selected.length === eligible.length ? [] : eligible)
        }} disabled={creating || result.suggestions.every((idea) => exists(idea))} className="text-xs font-medium text-[var(--primary)] underline">
          {selected.length === result.suggestions.filter((idea) => !exists(idea)).length ? uiT("Clear selection") : uiT("Select all")}
        </button>
        <button type="button" onClick={createSelected} disabled={creating || saving || selected.length === 0} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[var(--primary)] px-3 py-2 text-xs font-semibold text-[var(--theme-on-primary)] disabled:opacity-50">
          <Icon name="plus" size={14} />{creating ? uiT("Adding tasks…") : selected.length ? uiT("Use tasks ({value1})", {value1: selected.length}) : uiT("Use tasks")}
        </button>
      </div>}
      {result.suggestions.length === 0 && <p role="status" className="rounded-xl bg-[var(--theme-tint)] p-4 text-xs text-muted">{t("No new ideas this time. Existing or repeated tasks were filtered out. Try another request or add your own.")}</p>}
      <div className="grid items-start gap-2 sm:grid-cols-2">{result.suggestions.map((idea, index) => {
        const added = exists(idea)
        return <article key={idea.title} className="min-w-0 rounded-xl border border-soft bg-[var(--theme-surface)] p-3">
          <label className="flex items-start gap-2 text-sm font-semibold text-[var(--theme-text)]">
            <TaskStepCheckbox checked={selected.includes(index) && !added} onChange={() => toggleSelected(index)} disabled={creating || added} />
            <span className="min-w-0 [overflow-wrap:anywhere]">{idea.title}</span>
          </label>
          {added && <p className="mb-0 mt-1 text-[11px] text-muted">{t("Already in your day")}</p>}
          {idea.description && <p className="mb-0 mt-1 text-xs text-muted [overflow-wrap:anywhere]">{idea.description}</p>}
          {Number.isInteger(idea.estimated_minutes) && <div className="mt-2 flex items-center gap-1 rounded-lg bg-[var(--theme-tint)] px-2 py-1.5 text-xs"><Icon name="clock" size={14}/><span>{t('Estimated effort')}: {t('About {minutes} min',{minutes:idea.estimated_minutes})}</span><Why label={t('Why this estimate?')}>{idea.estimate_reason}</Why></div>}
          <Why label={uiT("See why {value1} was suggested", {value1: idea.title})}>{idea.reason}</Why>
          <div className="mt-2 grid grid-cols-2 items-start gap-1.5">
            <div className="min-w-0 rounded-lg bg-[var(--theme-tint)] px-2 py-1.5 text-[11px] text-[var(--theme-ink)]">
              <span className="block text-muted">{t("Chunk")}</span>
              <strong className="[overflow-wrap:anywhere]">{idea.chunk_name ?? (idea.chunk_id === null ? uiT("Unassigned") : uiT("Chunk {value1}", {value1: idea.chunk_id}))}</strong>
              <Why label={uiT("See why this chunk was chosen for {value1}", {value1: idea.title})}>{idea.chunk_reason}</Why>
            </div>
            <div className={`min-w-0 rounded-lg border px-2 py-1.5 text-[11px] ${priorityCard[idea.priority] ?? priorityCard.medium}`}>
              <span className="block text-muted">{t("Priority")}</span><strong>{t(priorityLabel[idea.priority] ?? priorityLabel.medium)}</strong>
              <Why label={uiT("See why this priority was chosen for {value1}", {value1: idea.title})}>{idea.priority_reason}</Why>
            </div>
          </div>
        </article>
      })}</div>
      <p role="status" className="sr-only">{result.suggestions.filter(exists).length}{" " + uiT("suggested tasks are in your day.")}</p>
      <details className="text-[10px] text-muted"><summary className="w-fit cursor-pointer">{t(t("What informed these ideas?"))}</summary><p>{result.history.goal_tasks}{" " + uiT("linked goal tasks and") + " "}{result.history.recent_tasks}{" " + uiT("recent tasks were considered as samples.")}</p></details>
    </section>}
    <div className="mt-5 flex items-center justify-between gap-3 border-t border-soft pt-3"><button type="button" onClick={onClose} disabled={saving || creating} className="min-h-10 rounded-lg px-3 text-xs text-muted hover:bg-[var(--theme-tint)]">{t("Done")}</button><Link to="/goals" className="text-xs font-medium text-[var(--primary)] underline">{t("Your goals")}</Link></div>
  </Modal>
}
