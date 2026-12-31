import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import { useI18n } from '../locale/useI18n'
import { goalProgress } from './dashboardData'
import { card, subtleLink } from './dashboardStyles'
import { CardHeading, DashboardError, DashboardSkeleton } from './DashboardParts'

export default function DashboardGoals({ data, onAddTask }) {
  const {t:uiT} = useI18n()

  const { t, language } = useI18n()
  return <section className={`${card} overview-secondary-card flex min-h-0 flex-col overflow-hidden lg:col-span-6`} aria-busy={data.loadingGoals}>
    <CardHeading icon="goals" title={t('Goals in motion')} to="/goals" action={t('View all')} />
    {data.loadingGoals ? <DashboardSkeleton rows={3} variant="goals" /> : data.goalsError ? <DashboardError message={uiT("Could not load your goals.")} onRetry={data.retryGoals} /> : data.goals.length ? <ul className="overview-card-scroll m-0 grid min-h-0 min-w-0 flex-1 content-start grid-cols-1 list-none gap-2 p-0" tabIndex={0} aria-label={t("Goals in motion")}>
      {data.goals.map((goal) => {
        const progress = goalProgress(goal)
        return <li key={goal.id} className="min-w-0 rounded-xl bg-[var(--theme-tint)] px-3 py-2.5">
          <Link to={`/goals?goal=${goal.id}`} className="block line-clamp-2 text-sm font-semibold text-inherit no-underline hover:text-[var(--primary)]"><bdi>{goal.title}</bdi></Link>
          {progress.percent == null ? <button type="button" className={`${subtleLink} mt-2`} onClick={() => onAddTask(goal)}>{t('Add a first step')}<Icon name="plus" size={12} /></button> : <>
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted"><span>{t('{done}/{total} linked tasks', { done: progress.completed, total: progress.total })}</span><span>{new Intl.NumberFormat(language === 'ar' ? 'ar-JO' : 'en', { style: 'percent', maximumFractionDigits: 0 }).format(progress.percent / 100)}</span></div>
            <div role="progressbar" aria-label={goal.title} aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--theme-surface)]"><div className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${progress.percent}%` }} /></div>
          </>}
        </li>
      })}
    </ul> : <div className="rounded-xl bg-[var(--theme-tint)] px-3 py-2.5"><p className="m-0 text-sm font-medium">{t('Give your next step a direction.')}</p><p className="mb-0 mt-2 text-xs leading-6 text-muted">{t('A goal can begin with one small task.')}</p><Link to="/goals" className={`${subtleLink} mt-2`}>{t('Explore my goals')}</Link></div>}
  </section>
}
