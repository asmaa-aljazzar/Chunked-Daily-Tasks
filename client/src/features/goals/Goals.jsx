import { useI18n as useUiI18n } from '../locale/useI18n'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useOutletContext } from 'react-router'
import Pagination from '../../components/ui/Pagination'
import usePagination from '../../hooks/usePagination'
import GoalCard from './GoalCard'
import GoalFilters from './GoalFilters.jsx'
import { filterGoals, defaultFilters } from './goalFiltering'

function GoalCards({ goals, context }) {
  const {t:uiT} = useUiI18n()

  const { items, controls } = usePagination(goals, 6)
  return <><div className="grid min-w-0 items-start gap-3 xl:grid-cols-2">{items.map((goal) => <GoalCard key={goal.id} goal={goal} {...context} />)}</div><Pagination {...controls} alwaysVisible label={uiT("Active goals")} /></>
}
export default function Goals() {
  const {t:uiT} = useUiI18n()

  const context = useOutletContext()
  const goals = useSelector((state) => state.goals.items)
  const [filters, setFilters] = useState({ ...defaultFilters })
  const active = goals.filter((goal) => !goal.is_archive && !goal.completed_at)
  const filtered = filterGoals(active, filters)
  return <section aria-label={uiT("Active goals")}>
    <GoalFilters value={filters} onChange={setFilters} count={filtered.length} />
    {filtered.length ? <GoalCards key={`${JSON.stringify(filters)}-${context.listVersion}`} goals={filtered} context={context} /> : <div className="rounded-[22px] border border-dashed border-soft px-5 py-7 text-center"><h2 className="m-0 text-sm font-semibold">{active.length ? uiT("No goals match these filters.") : uiT("No active goals.")}</h2><p className="mt-2 text-xs text-muted">{active.length ? uiT("Try a different search or clear your filters.") : ''}</p><button type="button" onClick={active.length ? () => setFilters({ ...defaultFilters }) : context.onAdd} className="min-h-10 rounded-xl px-4 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--theme-tint)]">{active.length ? uiT("Clear filters") : uiT("Add goal")}</button></div>}
  </section>
}


