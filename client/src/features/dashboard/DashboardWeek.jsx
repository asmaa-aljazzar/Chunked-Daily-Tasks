import { useState } from 'react'
import { useI18n } from '../locale/useI18n'
import { focusDuration } from './dashboardData'
import { card } from './dashboardStyles'
import { CardHeading, DashboardError, DashboardSkeleton } from './DashboardParts'

export default function DashboardWeek({ focus, onRetry }) {
  const { t, language } = useI18n()
  const [selected, setSelected] = useState(null)
  const days = focus?.data?.daily ?? []
  const active = days.find((day) => day.date === selected) ?? days.at(-1)
  const total = days.reduce((sum, day) => sum + day.seconds, 0)
  const maximum = Math.max(60, ...days.map((day) => day.seconds))
  const locale = language === 'ar' ? 'ar-JO-u-ca-gregory' : 'en'
  const label = (date, options) => new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
  return <section className={`${card} lg:col-span-7`}>
    <CardHeading icon="clock" title={t('Your week in focus')} />
    {!focus ? <DashboardSkeleton rows={3} /> : focus.error ? <DashboardError message="Could not load your focus history." onRetry={onRetry} /> : <>
      <div className="flex flex-wrap items-end justify-between gap-2"><p className="m-0 text-2xl font-semibold tracking-tight">{focusDuration(total, language)}</p><span className="text-[11px] text-muted">{t('Last 7 days')}</span></div>
      <div role="group" aria-label={t('Daily recorded focus')} className="mt-4 grid h-32 grid-cols-7 gap-2">
        {days.map((day) => <button key={day.date} type="button" aria-pressed={active?.date === day.date} aria-label={t('{date}: {duration}', { date: label(day.date, { dateStyle: 'long' }), duration: focusDuration(day.seconds, language) })} onClick={() => setSelected(day.date)} className="group flex min-w-0 flex-col items-center gap-2 rounded-lg p-1 focus-visible:outline-2 focus-visible:outline-[var(--primary)]">
          <span aria-hidden="true" className="flex h-24 w-full max-w-9 items-end overflow-hidden rounded-lg bg-[var(--theme-tint)]"><span className={`w-full rounded-lg transition-[height] duration-500 motion-reduce:transition-none ${active?.date === day.date ? 'bg-[var(--primary)]' : 'bg-[var(--theme-control-border)] group-hover:bg-[var(--primary)]'}`} style={{ height: day.seconds ? `${Math.max(5, day.seconds / maximum * 100)}%` : '0%' }} /></span>
          <span className="max-w-full truncate text-[10px] text-muted">{day.date === focus.data.today ? t('Today') : label(day.date, { weekday: 'short' })}</span>
        </button>)}
      </div>
      <p role="status" className="mb-0 mt-4 min-h-5 text-xs text-muted">{active && (total ? t('{date} / {duration} recorded', { date: label(active.date, { month: 'short', day: 'numeric' }), duration: focusDuration(active.seconds, language) }) : t('Your first focus session will appear here.'))}</p>
    </>}
  </section>
}
