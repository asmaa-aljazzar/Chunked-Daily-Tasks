import Select from '../../components/ui/Select'
import { useCallback, useId, useState } from 'react'
import FocusChartTooltip from './FocusChartTooltip'
import { useI18n } from '../locale/useI18n'
import { focusDuration, focusAxis, focusDateLabel, focusYears } from './dashboardData'
import { card } from './dashboardStyles'
import { DashboardError, FocusChartSkeleton } from './DashboardParts'

const selectClass = 'chunked-select-compact max-w-full'
const periods = { week: 'Week', month: 'Month', year: 'Year' }

export default function DashboardWeek({ focus, filter, onPeriod, onYear, onMonth, onRetry }) {
  const {t:uiT} = useI18n()

  const { t, language } = useI18n()
  const [selected, setSelected] = useState(null)
  const [tooltip, setTooltip] = useState(null)
  const tooltipId = useId()
  const clearTooltip = useCallback(() => setTooltip(null), [])
  const showTooltip = (point, event) => setTooltip({ date: point.date, anchor: event.currentTarget })
  const data = focus?.data
  const points = data?.series ?? []
  const hoveredPoint = tooltip && points.find((point) => point.date === tooltip.date)
  const active = points.find((point) => point.date === selected) ?? [...points].reverse().find((point) => point.seconds > 0) ?? points.at(-1)
  const { maximum, ticks } = focusAxis(points.map((point) => point.seconds), filter.period)
  const locale = language === 'ar' ? 'ar-JO-u-ca-gregory' : 'en'
  const dateLabel = (date, options) => focusDateLabel(date, locale, options)
  const exactLabel = (date) => dateLabel(date, filter.period === 'year' ? { month: 'long', year: 'numeric' } : { dateStyle: 'long' })
  const monthName = (month) => dateLabel('2000-' + String(month).padStart(2, '0') + '-01', { month: 'long' })
  const years = focusYears(filter.firstYear, filter.currentYear)
  const axisLabel = (seconds) => {
    const unit = seconds >= 3600 && seconds % 3600 === 0 ? 'hour' : 'minute'
    return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'narrow', maximumFractionDigits: 1 }).format(seconds / (unit === 'hour' ? 3600 : 60))
  }
  const labels = (point, index) => {
    if (filter.period === 'week') return [dateLabel(point.date, { month: 'numeric', day: 'numeric' }), true, true]
    if (filter.period === 'year') return [dateLabel(point.date, { month: 'short' }), true, index % 2 === 0]
    const last = points.length - 1
    return [dateLabel(point.date, { day: 'numeric' }), index === last || (index % 5 === 0 && index < last - 2), index === last || (index % 10 === 0 && index < last - 3)]
  }

  return <section className={card + ' lg:col-span-12'} aria-labelledby="overview-focus-heading" aria-busy={!focus}>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id="overview-focus-heading" className="m-0 text-base font-semibold">{t('Focus time')}</h2>
        <p className="mb-0 mt-1 text-xs text-muted">{t('Time recorded in completed focus sessions')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t('Focus period')} className="flex rounded-xl bg-[var(--theme-tint)] p-1">
          {Object.entries(periods).map(([key, label]) => <button type="button" key={key} aria-pressed={filter.period === key} onClick={() => { setSelected(null); clearTooltip(); onPeriod(key) }} className={'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ' + (filter.period === key ? 'bg-[var(--theme-surface)] text-[var(--primary)] shadow-sm' : 'text-muted hover:text-[var(--theme-text)]')}>{t(label)}</button>)}
        </div>
        {filter.period === 'month' && <Select className={selectClass} aria-label={t('Choose month')} value={filter.month} onChange={(event) => { setSelected(null); clearTooltip(); onMonth(Number(event.target.value)) }}>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => <option value={month} key={month} disabled={filter.year === filter.currentYear && month > filter.currentMonth}>{monthName(month)}</option>)}
        </Select>}
        {filter.period !== 'week' && <Select className={selectClass} aria-label={t('Choose year')} value={filter.year} onChange={(event) => { setSelected(null); clearTooltip(); onYear(Number(event.target.value)) }}>
          {years.map((year) => <option value={year} key={year}>{new Intl.NumberFormat(locale, { useGrouping: false }).format(year)}</option>)}
        </Select>}
      </div>
    </header>
    {!focus ? <FocusChartSkeleton {...filter} /> : !data && focus.error ? <DashboardError message={uiT("Could not load your focus history.")} onRetry={onRetry} /> : <>
      {focus.error && <div className="mt-3"><DashboardError message={uiT("Could not load your focus history.")} onRetry={onRetry} /></div>}
      <dl className="mb-4 mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [t('Total focus'), focusDuration(data.total_seconds, language)],
          [t('Active days'), new Intl.NumberFormat(locale).format(data.active_days)],
          [t('Average per active day'), focusDuration(data.average_seconds, language)],
          [t('Best day'), data.best_day ? focusDuration(data.best_day.seconds, language) : t('No sessions yet'), data.best_day && dateLabel(data.best_day.date, { month: 'short', day: 'numeric' })],
        ].map(([label, value, detail]) => <div key={label} className="min-w-0 rounded-xl bg-[var(--theme-tint)] px-3 py-2.5"><dt className="text-[11px] text-muted">{label}</dt><dd className="m-0 mt-1 text-base font-semibold tabular-nums sm:text-xl">{value}</dd>{detail && <span className="text-[10px] text-muted">{detail}</span>}</div>)}
      </dl>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>{t(filter.period === 'year' ? 'Monthly recorded focus' : 'Daily recorded focus')}</span>
        <span dir="ltr">{dateLabel(data.start_date, { month: 'short', day: 'numeric' })} – {dateLabel(data.end_date, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
      </div>
      <div dir="ltr" className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[3.5rem_minmax(0,1fr)]" role="group" aria-label={t('Recorded focus chart')}>
        <div aria-hidden="true" className="flex h-40 flex-col justify-between text-end text-[10px] tabular-nums text-muted sm:h-44">
          {[...ticks].reverse().map((tick) => <span key={tick} className="leading-none">{axisLabel(tick)}</span>)}
        </div>
        <div className="relative h-40 border-b border-soft sm:h-44">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-rows-4">{ticks.slice(1).map((tick) => <div key={tick} className="border-t border-dashed border-soft opacity-70" />)}</div>
          <div className="relative grid h-full gap-[2px] sm:gap-1.5" style={{ gridTemplateColumns: 'repeat(' + points.length + ', minmax(0, 1fr))' }}>
            {points.map((point) => <button key={point.date} type="button" aria-pressed={active?.date === point.date} aria-label={t('{date}: {duration}', { date: exactLabel(point.date), duration: focusDuration(point.seconds, language) })} aria-describedby={hoveredPoint?.date === point.date ? tooltipId : undefined}
              onPointerEnter={(event) => { if (event.pointerType !== 'touch') showTooltip(point, event) }}
              onPointerLeave={(event) => { if (event.pointerType !== 'touch' && !event.currentTarget.matches(':focus-visible')) clearTooltip() }}
              onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) showTooltip(point, event) }}
              onBlur={clearTooltip}
              onKeyDown={(event) => { if (event.key === 'Escape') clearTooltip() }}
              onClick={(event) => { setSelected(point.date); showTooltip(point, event) }} className="group flex min-w-0 items-end justify-center rounded-t-md focus-visible:outline-2 focus-visible:outline-[var(--primary)] hover:bg-[var(--theme-tint)]">
              <span aria-hidden="true" className={'w-full max-w-12 rounded-t-md transition-[height,background-color] duration-300 motion-reduce:transition-none ' + (active?.date === point.date ? 'bg-[var(--primary)]' : 'bg-[color-mix(in_srgb,var(--primary)_65%,var(--theme-surface))] group-hover:bg-[var(--primary)]')} style={{ height: point.seconds / maximum * 100 + '%', minHeight: point.seconds > 0 ? 2 : 0 }} />
            </button>)}
          </div>
        </div>
        <div />
        <div aria-hidden="true" className="grid min-h-7 gap-[2px] pt-2 text-center text-[10px] text-muted sm:gap-1.5" style={{ gridTemplateColumns: 'repeat(' + points.length + ', minmax(0, 1fr))' }}>
          {points.map((point, index) => {
            const [label, desktop, mobile] = labels(point, index)
            return <span key={point.date} className={'min-w-0 whitespace-nowrap ' + (desktop ? mobile ? '' : 'invisible sm:visible' : 'invisible')}>{label}</span>
          })}
        </div>
      </div>
      {hoveredPoint && tooltip && <FocusChartTooltip key={hoveredPoint.date} id={tooltipId} anchor={tooltip.anchor} date={exactLabel(hoveredPoint.date)} duration={focusDuration(hoveredPoint.seconds, language)} onDismiss={clearTooltip} />}
      <p role="status" className="mb-0 mt-1 min-h-5 text-xs text-muted">
        {data.total_seconds > 0 && active ? t('{date} / {duration} recorded', { date: exactLabel(active.date), duration: focusDuration(active.seconds, language) }) : t('No focus time recorded in this period.')}
      </p>
    </>}
  </section>
}
