import { useI18n } from '../locale/useI18n'
import CountUp from '../../components/ui/CountUp'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import Icon from '../../components/ui/Icon'
import DropdownMenu from '../../components/ui/DropdownMenu'
import Pagination from '../../components/ui/Pagination'
import usePagination from '../../hooks/usePagination'
import { saveDayTask } from '../../store/slices/daySlice.js'

export default function GoalCard({ goal, today, busy, onEdit, onTask, onIdeas, onDetails, onComplete, onDelete, onUpdateGoal }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const dispatch = useDispatch()
  const day = useSelector((state) => state.day)
  const [connecting, setConnecting] = useState(false)
  const done = goal.tasks.filter((task) => task.completedAt).length
  const available = day.tasks.filter((task) => task.plannedDate === today && task.goalId == null)
  const availablePage = usePagination(available, 5)
  return <article className="min-w-0 rounded-xl border border-soft bg-[var(--theme-surface)] p-4 [overflow-wrap:anywhere]">
    <div className="flex items-start gap-2">
      <h3 className="m-0 min-w-0 flex-1 text-sm font-semibold">
        <button type="button" onClick={() => onDetails(goal)} aria-label={uiT("View details for {value1}", {value1: goal.title})} className="group flex w-full items-start gap-3 rounded-lg text-start">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--theme-tint)] text-[var(--primary)] group-hover:bg-[var(--theme-tint-strong)]"><Icon name="goals" size={16} /></span>
          <span className="min-w-0 pt-1 whitespace-pre-wrap group-hover:underline [overflow-wrap:anywhere]">{goal.title}</span>
        </button>
      </h3>
      <DropdownMenu label={uiT("Actions for {value1}", {value1: goal.title})} items={[
        { label: 'View details', onSelect: () => onDetails(goal) },
        { label: 'Edit', onSelect: () => onEdit(goal), disabled: busy },
        { label: 'Connect existing task', onSelect: () => setConnecting(!connecting), disabled: busy },
        { label: 'Mark complete', onSelect: () => onComplete(goal), disabled: busy },
        { label: 'Archive', onSelect: () => onUpdateGoal({ id: goal.id, is_archive: true }), disabled: busy },
        { label: 'Delete permanently', icon: 'trash', danger: true, onSelect: () => onDelete(goal), disabled: busy },
      ]} />
    </div>
    {goal.description && <p className="mb-0 mt-3 whitespace-pre-wrap text-xs leading-5 text-muted [overflow-wrap:anywhere]">{goal.description}</p>}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-soft pt-3">
      <button type="button" onClick={() => onDetails(goal)} className="min-h-9 rounded-lg text-[11px] text-muted hover:text-[var(--primary)] hover:underline">{goal.tasks.length ? <><CountUp value={done} />/<CountUp value={goal.tasks.length} />{" " + uiT("tasks complete")}</> : uiT("View details")}</button>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => onComplete(goal)} disabled={busy} className="min-h-9 rounded-lg border border-[var(--theme-control-border)] px-3 text-xs font-medium text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{t("Mark as complete")}</button>
        <button type="button" onClick={() => onIdeas(goal)} disabled={busy} className="min-h-9 rounded-lg border border-[var(--theme-control-border)] px-3 text-xs font-medium text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{t("Suggest task")}</button>
        <button type="button" onClick={() => onTask(goal)} disabled={busy} className="min-h-9 rounded-lg px-2 text-xs font-medium text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{t("Add task")}</button>
      </div>
    </div>
    {connecting && <section aria-label={uiT("Connect tasks to {value1}", {value1: goal.title})} className="mt-3 rounded-lg border border-soft p-3">
      <h4 className="m-0 text-xs font-semibold">{uiT("Unlinked tasks from today")}</h4>
      {day.tasksStatus === 'loading' ? <p role="status" className="text-xs text-muted">{t("Loading tasks…")}</p> : <>
        {availablePage.items.length ? availablePage.items.map((task) => <div key={task.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0 text-xs">{task.title}</span><button type="button" onClick={() => dispatch(saveDayTask({ id: task.id, goalId: goal.id }))} disabled={busy} className="min-h-9 shrink-0 rounded-lg px-2 text-xs font-medium text-[var(--primary)] hover:bg-[var(--theme-tint)] disabled:opacity-50">{uiT("Connect")}</button></div>) : <p className="text-xs text-muted">{uiT("No unlinked tasks today.")}</p>}
        <Pagination {...availablePage.controls} alwaysVisible label={uiT("Available tasks for {value1}", {value1: goal.title})} />
      </>}
    </section>}
  </article>
}
