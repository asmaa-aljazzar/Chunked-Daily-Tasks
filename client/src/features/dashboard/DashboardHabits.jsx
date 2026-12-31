import { Link } from 'react-router'
import DayHabitRow from '../habits/DayHabitRow'
import { habitProgress } from '../habits/habitTracking'
import { useSelector } from 'react-redux'
import { useI18n } from '../locale/useI18n'
import { card, subtleLink } from './dashboardStyles'
import { CardHeading, DashboardError, DashboardSkeleton } from './DashboardParts'

export default function DashboardHabits({ data }) {
  const {t:uiT} = useI18n()

  const { t } = useI18n()
  const pending = useSelector((state) => state.habits.checkIns)
  const completed = data.habits.filter((habit) => { const progress = habitProgress(habit, data.today, pending[habit.id]); return progress.amount >= progress.target }).length
  return <section className={`${card} overview-secondary-card flex min-h-0 flex-col overflow-hidden lg:col-span-6`} aria-busy={data.loadingHabits}>
    <CardHeading icon="repeat" title={t('Today’s habits')} to="/habits" action={t('View all')} />
    {data.loadingHabits ? <DashboardSkeleton /> : data.habitsError ? <DashboardError message={uiT("Could not load today’s habits.")} onRetry={data.retryHabits} /> : data.habits.length ? <>
      <p className="mb-3 mt-0 text-xs text-muted">{t('{done} of {total} checked in', { done: completed, total: data.habits.length })}</p>
      <div className="overview-card-scroll grid min-h-0 min-w-0 flex-1 content-start grid-cols-1 gap-1" tabIndex={0} aria-label={t("Today's habits")}>{data.habits.map((habit) => <DayHabitRow key={habit.id} habit={habit} date={data.today} editable compact />)}</div>
    </> : <div className="rounded-2xl bg-[var(--theme-tint)] p-4"><p className="m-0 text-sm font-medium">{t('No habits scheduled today.')}</p><p className="mb-0 mt-2 text-xs leading-6 text-muted">{t('Keep it light, or choose a small habit to build on.')}</p><Link to="/habits" className={`${subtleLink} mt-2`}>{t('Explore my habits')}</Link></div>}
  </section>
}
