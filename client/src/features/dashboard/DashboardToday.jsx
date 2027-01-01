import DecoratedAction from '../decorations/DecoratedAction'
import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import Skeleton from '../../components/ui/Skeleton'
import TaskStepCheckbox from '../day/components/TaskStepCheckbox'
import { timeRange } from '../day/dayData'
import { rhythmLabel } from '../day/dayLabels'
import { needsRhythmSetup } from '../day/rhythmLibrary'
import { useI18n } from '../locale/useI18n'
import { nextTasks } from './dashboardData'
import { card, subtleLink, secondaryButton } from './dashboardStyles'
import { DashboardError, DashboardSkeleton } from './DashboardParts'

export default function DashboardToday({ data, onComplete, onEdit, onAdd }) {
  const {t:uiT} = useI18n()

  const { t, language } = useI18n()
  const { chunk, upcoming, tasks, today, rhythm, loadingTasks, loadingRhythm, tasksError, mutationBusy, retryTasks } = data
  const offerRhythmSetup = needsRhythmSetup({ ready: !loadingRhythm, rhythm, error: tasksError })
  const pending = nextTasks(tasks, chunk?.id)
  const completed = tasks.filter((task) => task.completedAt).length
  const progress = tasks.length ? Math.round(completed / tasks.length * 100) : 0
  const dayPath = `/day?date=${today}`
  return <section className={`${card} overview-primary-card flex min-h-0 flex-col overflow-hidden lg:col-span-7`} aria-label={t('Your next step')} aria-busy={loadingTasks || loadingRhythm}>
    <div className="flex shrink-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="m-0 flex items-center gap-2 text-[11px] font-semibold text-[var(--primary)]">
          <span aria-hidden="true" className={`size-2 rounded-full bg-[var(--primary)] ${chunk && !upcoming ? 'motion-safe:animate-pulse' : ''}`} />
          {t(chunk ? upcoming ? 'Coming up' : 'Current chunk' : 'Your next step')}
        </p>
        {loadingRhythm ? <><Skeleton className="mt-2 h-6 w-40" /><Skeleton className="mt-2 h-3 w-24" /></> : <>
          <h2 className="mb-0 mt-1 break-words text-xl font-semibold tracking-tight"><bdi>{chunk?.displayName ?? chunk?.name ?? t('Make a little space to begin.')}</bdi></h2>
          <p className="mb-0 mt-2 text-xs text-muted">{chunk ? timeRange(chunk, language) : rhythm ? rhythmLabel(rhythm, t) : t('A fresh day, at your pace.')}</p>
        </>}
      </div>
      {loadingTasks ? <Skeleton className="h-7 w-24 rounded-full" /> : !tasksError && <span className="rounded-full bg-[var(--theme-tint)] px-3 py-1.5 text-[11px] font-medium text-[var(--theme-ink)]">{t('{done} of {total} done', { done: completed, total: tasks.length })}</span>}
    </div>
    {loadingTasks ? <Skeleton className="mb-3 mt-3 h-1.5 w-full rounded-full" /> : !tasksError && <div className="mb-3 mt-3 h-1.5 shrink-0 overflow-hidden rounded-full bg-[var(--theme-tint)]" role="progressbar" aria-label={t('Today’s task progress')} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
    </div>}
    <div className="overview-card-scroll overview-tasks-scroll min-h-0 min-w-0 flex-1" tabIndex={0} aria-label={t("Your next step")}>
      {loadingTasks ? <DashboardSkeleton /> : tasksError ? <DashboardError message={uiT("Could not load today’s tasks.")} onRetry={retryTasks} /> : pending.length ? <ul className="m-0 grid list-none gap-1 p-0">
        {pending.map((task) => {
          const steps = task.checklistItems ?? []
          const done = steps.filter((step) => step.completedAt).length
          const blocked = done < steps.length
          return <li key={task.id} className="overview-task-row flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--theme-tint)]">
            <TaskStepCheckbox checked={false} disabled={task.completionPending || mutationBusy || blocked} aria-label={t(blocked ? 'Finish the steps for {title}' : 'Complete {title}', { title: task.title })} title={blocked ? t('Open this task to finish its steps.') : undefined} onChange={(event) => onComplete(task, event.currentTarget.getBoundingClientRect())} />
            <button type="button" disabled={task.completionPending} className="min-w-0 flex-1 rounded-lg text-start" onClick={() => onEdit(task)}>
              <span className="block line-clamp-2 text-sm font-medium leading-5 [overflow-wrap:anywhere]"><bdi>{task.title}</bdi></span>
              {(steps.length > 0 || task.goalTitle) && <span className="mt-1 block truncate text-[10px] leading-3 text-muted">{steps.length > 0 ? t('{done}/{total} steps', { done, total: steps.length }) : task.goalTitle}</span>}
            </button>
            {task.priority === 'high' && <span className="shrink-0 rounded-full bg-[var(--theme-accent-tint)] px-2 py-1 text-[9px] font-semibold text-[var(--theme-ink)]">{t('Important')}</span>}
          </li>
        })}
      </ul> : <div className="rounded-xl bg-[var(--theme-tint)] px-3 py-2.5">
        <p className="m-0 text-sm font-semibold">{t(tasks.length && completed === tasks.length ? 'You’ve finished what you planned.' : chunk ? 'A little breathing room here.' : 'Start with one small task.')}</p>
        <p className="mb-0 mt-1 text-xs leading-5 text-muted">{t(tasks.length && completed === tasks.length ? 'Take a pause, or make room for something else.' : chunk ? 'Add something to this chunk, or look at the rest of your day.' : 'Choose one thing you’d like to move forward today.')}</p>
        <button type="button" onClick={onAdd} className={subtleLink}>{t('Add task')}<Icon name="plus" size={13} /></button>
      </div>}
    </div>
    <footer className="mt-auto flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-soft pt-3">
      <Link to={dayPath} className={secondaryButton}>{t('Open my day')}<Icon name="chevron-right" size={13} className="rtl:rotate-180" /></Link>
      {offerRhythmSetup && <DecoratedAction compact to="/day/rhythms" icon={<Icon name="clock" size={15}/>}>{t('Set your rhythm')}</DecoratedAction>}
      {data.overdueCount > 0 && <Link to="/day?review=overdue" className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-muted no-underline hover:text-[var(--primary)]">{t('Review {count} overdue tasks', { count: data.overdueCount })}</Link>}
    </footer>
  </section>
}
