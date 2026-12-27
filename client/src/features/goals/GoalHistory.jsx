import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import { useSelector } from 'react-redux'
import Pagination from '../../components/ui/Pagination'
import usePagination from '../../hooks/usePagination'
import GoalFilters from './GoalFilters.jsx'
import { filterGoals, defaultFilters } from './goalFiltering'
import { saveGoal } from './goalsSlice'

const formatDate = (value) => value ? new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(new Date(value)) : '-'
function HistoryTable({ goals, kind, busy, onRestore, onDetails, onDelete }) {
  const { t } = useI18n()
  const { items, controls } = usePagination(goals, 10)
  return <div className="surface overflow-hidden rounded-2xl border border-soft">
    <div className="overflow-x-auto"><table className="w-full min-w-[650px] border-collapse text-left text-xs"><caption className="sr-only">{kind === 'completed' ? 'Completed' : 'Archived'} goals</caption><thead className="bg-[var(--theme-tint)] text-[var(--theme-text)]"><tr><th scope="col" className="px-4 py-3 font-semibold">{t("Goal")}</th><th scope="col" className="px-4 py-3 font-semibold">{t("Linked tasks")}</th><th scope="col" className="px-4 py-3 font-semibold">{kind === 'completed' ? 'Completed' : 'Last updated'}</th><th scope="col" className="px-4 py-3 text-right font-semibold">Action</th></tr></thead><tbody>{items.length ? items.map((goal) => <tr key={goal.id} className="border-t border-soft"><td className="max-w-xs px-4 py-4"><button type="button" onClick={() => onDetails(goal)} className="rounded text-left font-semibold hover:text-[var(--primary)] hover:underline [overflow-wrap:anywhere]">{goal.title}</button>{goal.description && <p className="mb-0 mt-1 whitespace-pre-wrap text-[11px] leading-5 text-muted [overflow-wrap:anywhere]">{goal.description}</p>}</td><td className="px-4 py-4 tabular-nums text-muted">{goal.tasks.filter((task) => task.completedAt).length} / {goal.tasks.length} complete</td><td className="whitespace-nowrap px-4 py-4 text-muted">{formatDate(kind === 'completed' ? goal.completed_at : goal.updated_at)}</td><td className="px-4 py-4 text-right"><div className="flex justify-end gap-2"><button type="button" onClick={() => onRestore(goal)} disabled={busy} aria-label={`Restore ${goal.title} to in progress`} className="min-h-10 rounded-xl border border-[var(--theme-control-border)] bg-[var(--theme-tint)] px-3 py-2 text-xs font-semibold text-[var(--theme-ink)] hover:bg-[var(--theme-tint-strong)] disabled:opacity-50">Restore</button><button type="button" onClick={() => onDelete(goal)} disabled={busy} aria-label={`Delete ${goal.title}`} className="min-h-10 rounded-xl border border-[var(--theme-danger-border)] px-3 py-2 text-xs font-semibold text-[var(--theme-danger)] disabled:opacity-50">{t("Delete")}</button></div></td></tr>) : <tr><td colSpan={4} className="px-4 py-10 text-center text-muted">No goals match these filters.</td></tr>}</tbody></table></div>
    <div className="px-4 pb-4"><Pagination {...controls} alwaysVisible label={`${kind} goals`} /></div>
  </div>
}
export default function GoalHistory({ kind }) {


  const { busy, onDetails, onDelete, onUpdateGoal } = useOutletContext()
  const goals = useSelector((state) => state.goals.items)
  const [filters, setFilters] = useState({ ...defaultFilters })
  const [message, setMessage] = useState('')
  const selected = goals.filter((goal) => kind === 'completed' ? !goal.is_archive && goal.completed_at : goal.is_archive)
  const filtered = filterGoals(selected, { ...filters, dateField: kind === 'completed' ? 'completed_at' : 'updated_at' })
  async function restore(goal) {
    setMessage('')
    const action = await onUpdateGoal({ id: goal.id, completed_at: null, is_archive: false })
    if (saveGoal.fulfilled.match(action)) setMessage(`${goal.title} is back in progress. Its linked tasks are unchanged.`)
  }
  return <section aria-label={`${kind} goals`}>

    <h2 className="mb-4 mt-0 text-base font-semibold">{kind === 'completed' ? 'Completed goals' : 'Archived goals'}</h2>

    <GoalFilters value={filters} onChange={setFilters} count={filtered.length} includeDates dateLabel={kind === 'completed' ? 'Completed' : 'Updated'} />
    {message && <p role="status" className="mb-3 rounded-xl bg-[var(--theme-tint)] px-4 py-3 text-xs text-[var(--theme-ink)]">{message} <Link to="/goals" className="underline">View active goals</Link></p>}
    <HistoryTable key={`${kind}-${JSON.stringify(filters)}`} goals={filtered} kind={kind} busy={busy} onRestore={restore} onDetails={onDetails} onDelete={onDelete} />
  </section>
}



