import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import TaskStepCheckbox from '../day/components/TaskStepCheckbox'
import { timeRange } from '../day/dayData'
import { rhythmLabel } from '../day/dayLabels'
import { useI18n } from '../locale/useI18n'
import { nextTasks } from './dashboardData'
import { card, subtleLink } from './dashboardStyles'
import { DashboardError, DashboardSkeleton } from './DashboardParts'

export default function DashboardToday({ data, onComplete, onEdit, onAdd }) {
  const { t, language } = useI18n()
  const { chunk, upcoming, tasks, today, rhythm, loadingTasks, tasksError, mutationBusy, retryTasks } = data
  const pending = nextTasks(tasks, chunk?.id)
  const completed = tasks.filter((task) => task.completedAt).length
  const progress = tasks.length ? Math.round(completed / tasks.length * 100) : 0
  const dayPath = `/day?date=${today}`
  return <section className={`${card} flex flex-col lg:col-span-8`} aria-label={t('Your next step')}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="m-0 flex items-center gap-2 text-[11px] font-semibold text-[var(--primary)]">
          <span aria-hidden="true" className={`size-2 rounded-full bg-[var(--primary)] ${chunk && !upcoming ? 'motion-safe:animate-pulse' : ''}`} />
          {t(chunk ? upcoming ? 'Coming up' : 'Current chunk' : 'Your next step')}
        </p>
        <h2 className="mb-0 mt-2 break-words text-2xl font-semibold tracking-tight sm:text-3xl"><bdi>{chunk?.displayName ?? chunk?.name ?? t('Make a little space to begin.')}</bdi></h2>
        <p className="mb-0 mt-2 text-xs text-muted">{chunk ? timeRange(chunk, language) : rhythm ? rhythmLabel(rhythm, t) : t('A fresh day, at your pace.')}</p>
      </div>
      {!loadingTasks && <span className="rounded-full bg-[var(--theme-tint)] px-3 py-1.5 text-[11px] font-medium text-[var(--theme-ink)]">{t('{done} of {total} done', { done: completed, total: tasks.length })}</span>}
    </div>
    <div className="mb-4 mt-5 h-1.5 overflow-hidden rounded-full bg-[var(--theme-tint)]" role="progressbar" aria-label={t('Today’s task progress')} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
    </div>
    <div className="min-h-40 flex-1">
      {loadingTasks ? <DashboardSkeleton /> : tasksError ? <DashboardError message="Could not load today’s tasks." onRetry={retryTasks} /> : pending.length ? <ul className="m-0 grid list-none gap-1 p-0">
        {pending.slice(0, 3).map((task) => {
          const steps = task.checklistItems ?? []
          const done = steps.filter((step) => step.completedAt).length
          const blocked = done < steps.length
          return <li key={task.id} className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 hover:bg-[var(--theme-tint)]">
            <TaskStepCheckbox checked={false} disabled={task.completionPending || mutationBusy || blocked} aria-label={t(blocked ? 'Finish the steps for {title}' : 'Complete {title}', { title: task.title })} title={blocked ? t('Open this task to finish its steps.') : undefined} onChange={(event) => onComplete(task, event.currentTarget.getBoundingClientRect())} />
            <button type="button" disabled={task.completionPending} className="min-w-0 flex-1 rounded-lg text-start" onClick={() => onEdit(task)}>
              <span className="block line-clamp-2 text-sm font-medium [overflow-wrap:anywhere]"><bdi>{task.title}</bdi></span>
              {(steps.length > 0 || task.goalTitle) && <span className="mt-1 block truncate text-[10px] text-muted">{steps.length > 0 ? t('{done}/{total} steps', { done, total: steps.length }) : task.goalTitle}</span>}
            </button>
            {task.priority === 'high' && <span className="shrink-0 rounded-full bg-[var(--theme-accent-tint)] px-2 py-1 text-[9px] font-semibold text-[var(--theme-ink)]">{t('Important')}</span>}
          </li>
        })}
      </ul> : <div className="rounded-2xl bg-[var(--theme-tint)] px-4 py-5">
        <p className="m-0 text-sm font-semibold">{t(tasks.length && completed === tasks.length ? 'You’ve finished what you planned.' : chunk ? 'A little breathing room here.' : 'Start with one small task.')}</p>
        <p className="mb-0 mt-2 text-xs leading-6 text-muted">{t(tasks.length && completed === tasks.length ? 'Take a pause, or make room for something else.' : chunk ? 'Add something to this chunk, or look at the rest of your day.' : 'Choose one thing you’d like to move forward today.')}</p>
        <button type="button" onClick={onAdd} className={subtleLink}>{t('Add task')}<Icon name="plus" size={13} /></button>
      </div>}
    </div>
    <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-soft pt-3">
      <Link to={dayPath} className={subtleLink}>{t('Open my day')}<Icon name="chevron-right" size={13} className="rtl:rotate-180" /></Link>
      {data.overdueCount > 0 && <Link to="/day?review=overdue" className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-muted no-underline hover:text-[var(--primary)]">{t('Review {count} overdue tasks', { count: data.overdueCount })}</Link>}
    </footer>
  </section>
}
