import { useI18n } from '../../locale/useI18n'
import { longDate } from '../dayData'
import CollapsedSidebarStreak from '../../../components/user/CollapsedSidebarStreak'
import DayReminder from './DayReminder'
import CountUp from '../../../components/ui/CountUp'
import './DayHero.css'

export default function DayHero({ date, completedCount, taskCount, loading = false, settled, celebrationId, sign, mascot, unassignedCount, showingUnassigned, onSelectUnassigned, plannerNote = false }) {
  const { t, language } = useI18n()
  const allDone = taskCount > 0 && completedCount === taskCount
  const complete = !loading && settled && allDone
  const progress = allDone ? 100 : taskCount ? Math.min(99, Math.round((completedCount / taskCount) * 100)) : 0
  return <section className={`relative mt-5 grid items-center gap-3 border-b border-soft pb-4 sm:grid-cols-[minmax(0,1fr)_220px] ${sign ? 'lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]' : ''}`}>
    <div className="flex min-w-0 items-center gap-2 sm:col-start-1 sm:row-start-1">
      {mascot}
      <div className="min-w-0">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="m-0 text-lg font-semibold">{longDate(date, language)}</h1>
          {plannerNote && <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <div className="mono flex shrink-0 items-center gap-2 text-[10px] uppercase tracking-[.15em] rtl:normal-case rtl:tracking-normal text-muted"><span className="size-1.5 rounded-full bg-[var(--theme-accent)]" />{t("Day planner")}</div>
            <DayReminder />
          </div>}
          <CollapsedSidebarStreak />
        </div>
        <p className="mb-0 mt-1 flex min-h-4 flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-muted">{!loading && <><span>{t("All tasks:")} <CountUp locale={language} value={taskCount} /></span><span>{t("/ Completed:")} <CountUp locale={language} value={completedCount} /></span><span>{t("/ Remaining:")} <CountUp locale={language} value={taskCount - completedCount} /></span></>}</p>
      </div>
    </div>
    {sign && <div className="min-w-0 justify-self-center sm:col-span-2 sm:row-start-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">{sign}</div>}
    <div className={`grid w-full justify-self-end gap-1 sm:col-start-2 sm:row-start-1 sm:max-w-[220px] ${sign ? 'lg:col-start-3' : ''}`}>
      <div role="progressbar" aria-label={t("Task completion for this date")} aria-busy={loading} aria-valuenow={loading ? undefined : progress} aria-valuemin={0} aria-valuemax={100} className="relative flex h-4 w-full items-center">
        <div className={`ms-1.5 h-1.5 flex-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--primary)_15%,transparent)] ${complete ? 'day-progress-complete' : ''}`}>
          <div className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${loading ? 0 : progress}%` }} />
          {complete && celebrationId && <span className="day-progress-shine" key={celebrationId} aria-hidden="true" />}
        </div>
        <span aria-hidden="true" className="absolute start-0 size-3 rounded-full border-2 border-[var(--theme-background)] bg-[var(--primary)] ring-1 ring-[color-mix(in_srgb,var(--primary)_35%,transparent)]" />
      </div>
      {onSelectUnassigned && <button type="button" aria-pressed={showingUnassigned} onClick={onSelectUnassigned}
        className="min-h-10 justify-self-end rounded-lg px-2 py-1 text-xs font-medium text-[var(--theme-ink)] hover:bg-[var(--theme-tint)] active:bg-[var(--theme-tint-strong)] aria-pressed:bg-[var(--theme-tint)]">
        {loading ? t('Unassigned tasks') : t('{count} unassigned tasks', { count: unassignedCount })}
      </button>}
    </div>
  </section>
}
