import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import { useDispatch } from 'react-redux'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/ui/Icon'
import Pagination from '../../components/ui/Pagination'
import usePagination from '../../hooks/usePagination'
import { saveDayTask } from '../../store/slices/daySlice.js'
import { displayDate } from '../day/dayData'

export default function GoalDetailsDialog({ goal, busy, onClose, onEdit, onTask, onIdeas, onComplete, onDelete }) {
  const {t:uiT} = useI18n()

  const { t,language,timezone } = useI18n()
  const dispatch = useDispatch()
  const [taskId, setTaskId] = useState(null)
  const page = usePagination(goal.tasks, 5)
  const task = goal.tasks.find((item) => item.id === taskId)
  return <Modal title={task ? task.title : goal.title} titleClassName="m-0 whitespace-pre-wrap text-xl font-semibold [overflow-wrap:anywhere]" onClose={onClose} className="max-w-lg">
    {task ? <>
      <button type="button" onClick={() => setTaskId(null)} className="mt-3 min-h-9 text-xs text-[var(--primary)] underline">{uiT("Back to goal")}</button>
      {task.description && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted [overflow-wrap:anywhere]">{task.description}</p>}
      <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs"><dt className="text-muted">{t("Date")}</dt><dd className="m-0">{displayDate(task.plannedDate,language,timezone)}</dd><dt className="text-muted">{t("Chunk")}</dt><dd className="m-0">{task.chunkName ?? uiT("Unassigned")}</dd><dt className="text-muted">{t("Priority")}</dt><dd className="m-0">{{ low: 'Low', medium: 'Usual', high: 'Important' }[task.priority]}</dd><dt className="text-muted">{uiT("Status")}</dt><dd className="m-0">{task.completedAt ? uiT("Completed") : uiT("Unfinished")}</dd></dl>
    </> : <>
      <p className="mt-3 text-xs text-muted">{goal.is_archive ? uiT("Archived") : goal.completed_at ? uiT("Completed") : uiT("In progress")}</p>
      {goal.description ? <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-muted [overflow-wrap:anywhere]">{goal.description}</p> : <p className="mt-4 text-xs text-muted">{uiT("No description.")}</p>}
      <section className="mt-5 border-t border-soft pt-4" aria-label={t("Linked tasks")}><h3 className="m-0 text-sm font-semibold">{uiT("Tasks (")}{goal.tasks.length})</h3>
        {page.items.length ? <ul className="m-0 mt-2 list-none divide-y divide-[var(--theme-track)] p-0">{page.items.map((item) => <li key={item.id} className="flex items-start gap-2 py-3">
          <button type="button" onClick={() => setTaskId(item.id)} className="group flex min-w-0 flex-1 items-start gap-2 rounded-lg text-start"><span className="mt-0.5 shrink-0 text-[var(--primary)]"><Icon name={item.completedAt ? 'check' : 'compass'} size={15} /></span><span className="min-w-0"><span className="block whitespace-pre-wrap text-xs font-medium group-hover:underline [overflow-wrap:anywhere]">{item.title}</span><span className="mt-1 block text-[10px] text-muted">{displayDate(item.plannedDate,language,timezone)} / {item.chunkName ?? uiT("Unassigned")}</span></span></button>
          <button type="button" onClick={() => dispatch(saveDayTask({ id: item.id, goalId: null }))} disabled={busy} className="min-h-9 shrink-0 rounded-lg px-2 text-[11px] text-muted hover:bg-[var(--theme-tint)] disabled:opacity-50">{uiT("Unlink")}</button>
        </li>)}</ul> : <p className="mt-3 text-xs text-muted">{uiT("No linked tasks.")}</p>}
        <Pagination {...page.controls} alwaysVisible label={uiT("Goal tasks")} />
      </section>
      <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => onEdit(goal)} disabled={busy} className="min-h-10 rounded-lg border border-soft px-3 text-xs text-[var(--primary)] disabled:opacity-50">{t("Edit goal")}</button>{!goal.is_archive && !goal.completed_at && <><button type="button" onClick={() => onComplete(goal)} disabled={busy} className="min-h-10 rounded-lg border border-[var(--theme-control-border)] px-3 text-xs font-semibold text-[var(--primary)] disabled:opacity-50">{t("Mark as complete")}</button><button type="button" onClick={() => onTask(goal)} disabled={busy} className="min-h-10 rounded-lg border border-soft px-3 text-xs text-[var(--primary)] disabled:opacity-50">{t("Add task")}</button><button type="button" onClick={() => onIdeas(goal)} disabled={busy} className="min-h-10 rounded-lg border border-soft px-3 text-xs text-[var(--primary)] disabled:opacity-50">{t("Suggest task")}</button></>}<button type="button" onClick={() => onDelete(goal)} disabled={busy} className="min-h-10 rounded-lg border border-[var(--theme-danger-border)] px-3 text-xs text-[var(--theme-danger)] disabled:opacity-50">{uiT("Delete permanently")}</button></div>
    </>}
    <button type="button" onClick={onClose} className="mt-5 min-h-10 rounded-lg bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--theme-on-primary)]">{t("Close")}</button>
  </Modal>
}
