import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { useSelector } from 'react-redux'
import Pagination from '../../components/ui/Pagination'
import usePagination from '../../hooks/usePagination'
import GoalFilters from './GoalFilters.jsx'
import { filterGoals, defaultFilters } from './goalFiltering'
import { saveGoal } from '../../store/slices/goalsSlice.js'

const formatDate = (value, language) => value ? new Intl.DateTimeFormat(language==='ar'?'ar-JO-u-ca-gregory':'en', { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value)) : '-'
function HistoryTable({ goals, kind, busy, onRestore, onDetails, onDelete }) {
  const {t:uiT} = useI18n()

  const { t,language } = useI18n()
  const { items, controls } = usePagination(goals, 10)
  const dateLabel = kind === 'completed' ? uiT("Completed") : uiT("Last updated")
  return <div className="surface overflow-hidden rounded-2xl border border-soft">
    <ul className="m-0 list-none p-0 lg:hidden" aria-label={uiT(kind === "completed" ? "Completed goals" : "Archived goals")}>
      {items.length ? items.map(goal => <li key={goal.id} className="grid min-w-0 gap-3 border-b border-soft p-4">
        <div className="min-w-0">
          <button type="button" onClick={() => onDetails(goal)} className="min-h-11 w-full rounded text-start text-sm font-semibold hover:text-[var(--primary)] hover:underline [overflow-wrap:anywhere]">{goal.title}</button>
          {goal.description && <p className="m-0 whitespace-pre-wrap text-xs leading-5 text-muted [overflow-wrap:anywhere]">{goal.description}</p>}
        </div>
        <dl className="m-0 grid grid-cols-2 gap-2 text-xs text-muted">
          <div className="min-w-0"><dt className="font-semibold">{t("Linked tasks")}</dt><dd className="m-0 mt-1 tabular-nums">{goal.tasks.filter(task => task.completedAt).length} / {goal.tasks.length} {uiT("complete")}</dd></div>
          <div className="min-w-0"><dt className="font-semibold">{dateLabel}</dt><dd className="m-0 mt-1 [overflow-wrap:anywhere]">{formatDate(kind === 'completed' ? goal.completed_at : goal.updated_at, language)}</dd></div>
        </dl>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => onRestore(goal)} disabled={busy} aria-label={uiT("Restore {value1} to in progress", {value1: goal.title})} className="min-h-11 flex-1 whitespace-nowrap rounded-xl border border-[var(--theme-control-border)] bg-[var(--theme-tint)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)] hover:bg-[var(--theme-tint-strong)] disabled:opacity-50">{uiT("Restore")}</button>
          <button type="button" onClick={() => onDelete(goal)} disabled={busy} aria-label={uiT("Delete {value1}", {value1: goal.title})} className="min-h-11 flex-1 whitespace-nowrap rounded-xl border border-[var(--theme-danger-border)] px-3 py-2 text-xs font-semibold text-[var(--theme-danger)] disabled:opacity-50">{t("Delete")}</button>
        </div>
      </li>) : <li className="px-4 py-10 text-center text-xs text-muted">{uiT("No goals match these filters.")}</li>}
    </ul>
    <div className="hidden overflow-x-auto lg:block"><table className="w-full min-w-[650px] border-collapse text-start text-xs"><caption className="sr-only">{uiT(kind === "completed" ? "Completed goals" : "Archived goals")}</caption><thead className="bg-[var(--theme-tint)] text-[var(--theme-text)]"><tr><th scope="col" className="px-4 py-3 font-semibold">{t("Goal")}</th><th scope="col" className="px-4 py-3 font-semibold">{t("Linked tasks")}</th><th scope="col" className="px-4 py-3 font-semibold">{kind === 'completed' ? uiT("Completed") : uiT("Last updated")}</th><th scope="col" className="px-4 py-3 text-end font-semibold">{uiT("Action")}</th></tr></thead><tbody>{items.length ? items.map((goal) => <tr key={goal.id} className="border-t border-soft"><td className="max-w-xs px-4 py-4"><button type="button" onClick={() => onDetails(goal)} className="rounded text-start font-semibold hover:text-[var(--primary)] hover:underline [overflow-wrap:anywhere]">{goal.title}</button>{goal.description && <p className="mb-0 mt-1 whitespace-pre-wrap text-[11px] leading-5 text-muted [overflow-wrap:anywhere]">{goal.description}</p>}</td><td className="px-4 py-4 tabular-nums text-muted">{goal.tasks.filter((task) => task.completedAt).length} / {goal.tasks.length}{" " + uiT("complete")}</td><td className="whitespace-nowrap px-4 py-4 text-muted">{formatDate(kind === 'completed' ? goal.completed_at : goal.updated_at, language)}</td><td className="px-4 py-4 text-end"><div className="flex justify-end gap-2"><button type="button" onClick={() => onRestore(goal)} disabled={busy} aria-label={uiT("Restore {value1} to in progress", {value1: goal.title})} className="min-h-11 whitespace-nowrap rounded-xl border border-[var(--theme-control-border)] bg-[var(--theme-tint)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)] hover:bg-[var(--theme-tint-strong)] disabled:opacity-50">{uiT("Restore")}</button><button type="button" onClick={() => onDelete(goal)} disabled={busy} aria-label={uiT("Delete {value1}", {value1: goal.title})} className="min-h-11 whitespace-nowrap rounded-xl border border-[var(--theme-danger-border)] px-3 py-2 text-xs font-semibold text-[var(--theme-danger)] disabled:opacity-50">{t("Delete")}</button></div></td></tr>) : <tr><td colSpan={4} className="px-4 py-10 text-center text-muted">{uiT("No goals match these filters.")}</td></tr>}</tbody></table></div>
    <div className="px-4 pb-4"><Pagination {...controls} alwaysVisible label={uiT(kind === "completed" ? "Completed goals" : "Archived goals")} /></div>
  </div>
}
export default function GoalHistory({ kind }) {
  const {t:uiT} = useI18n()



  const { busy, onDetails, onDelete, onUpdateGoal } = useOutletContext()
  const goals = useSelector((state) => state.goals.items)
  const [filters, setFilters] = useState({ ...defaultFilters })
  const [message, setMessage] = useState('')
  const selected = goals.filter((goal) => kind === 'completed' ? !goal.is_archive && goal.completed_at : goal.is_archive)
  const filtered = filterGoals(selected, { ...filters, dateField: kind === 'completed' ? 'completed_at' : 'updated_at' })
  async function restore(goal) {
    setMessage('')
    const action = await onUpdateGoal({ id: goal.id, completed_at: null, is_archive: false })
    if (saveGoal.fulfilled.match(action)) setMessage(uiT('{name} is back in progress. Its linked tasks are unchanged.',{name:goal.title}))
  }
  return <section aria-label={uiT(kind === "completed" ? "Completed goals" : "Archived goals")}>

    <h2 className="mb-4 mt-0 text-base font-semibold">{kind === 'completed' ? uiT("Completed goals") : uiT("Archived goals")}</h2>

    <GoalFilters value={filters} onChange={setFilters} count={filtered.length} includeDates dateLabel={kind === 'completed' ? 'Completed' : 'Updated'} />
    {message && <p role="status" className="mb-3 rounded-xl bg-[var(--theme-tint)] px-4 py-3 text-xs text-[var(--theme-ink)]">{message} <Link to="/goals" className="underline">{uiT("View active goals")}</Link></p>}
    <HistoryTable key={`${kind}-${JSON.stringify(filters)}`} goals={filtered} kind={kind} busy={busy} onRestore={restore} onDetails={onDetails} onDelete={onDelete} />
  </section>
}



