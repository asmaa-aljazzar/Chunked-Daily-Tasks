import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import api from '../../api'
import Icon from '../../components/ui/Icon'
import { useI18n } from '../locale/useI18n'
import { card, secondaryButton } from './dashboardStyles'
import { reflectionQuestion, reflectionCheckIn } from './reflectionCheckIn'

export default function DashboardReflectionCard({ userId, today }) {
  const { t, language } = useI18n()
  const [attempt, setAttempt] = useState(0)
  const key = [userId, today, attempt].join(':')
  const [result, setResult] = useState(null)
  useEffect(() => {
    const request = new AbortController()
    api.get('/api/reflections/check-in', { signal: request.signal, timeout: 8000 })
      .then(({ data }) => {
        if (!request.signal.aborted) setResult({ key, status: 'ready', metadata: data })
      })
      .catch(() => {
        if (!request.signal.aborted) setResult({ key, status: 'error' })
      })
    return () => request.abort()
  }, [key])
  const current = result?.key === key ? result : null
  const summary = reflectionCheckIn(current?.metadata, today, current?.status ?? 'loading')
  const locale = language === 'ar' ? 'ar-JO-u-ca-gregory' : 'en'
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const dateLabel = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' })
  return <section className={card + ' flex min-h-0 flex-1 flex-col gap-3'}>
    <div className="flex min-w-0 items-start gap-3">
      <span className="inline-flex shrink-0 rounded-xl bg-[var(--theme-tint)] p-2 text-[var(--primary)]"><Icon name="book" size={18} /></span>
      <div className="min-w-0 flex-1">
        <h2 className="m-0 text-sm font-semibold">{t('A moment to look back')}</h2>
        <p className="mb-0 mt-2 text-xs leading-5 text-muted">{t(reflectionQuestion(today))}</p>
        <span role="status" className="mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--theme-tint)] px-2 py-1 text-[10px] font-medium text-[var(--theme-ink)]">
          {summary.status === 'Reflected today' && <Icon name="check" size={12} />}{t(summary.status)}
        </span>
      </div>
    </div>
    <div className="min-w-0 rounded-xl border border-soft px-2 py-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-1 px-1">
        <h3 className="m-0 text-xs font-semibold">{t('Last 7 days')}</h3>
        {summary.ready && <span className="text-[10px] text-muted">{t('{count} of 7 days reflected', { count: summary.count })}</span>}
      </div>
      <ul aria-label={t('Reflection check-ins')} className="m-0 grid list-none grid-cols-7 gap-1 p-0">
        {summary.days.map(({ date, written }) => {
          const day = new Date(date + 'T00:00:00Z')
          const state = written === null ? 'Unknown' : written ? 'Reflected' : 'Not written'
          return <li key={date} aria-current={date === today ? 'date' : undefined} aria-label={`${dateLabel.format(day)}: ${t(state)}`} className="flex min-w-0 flex-col items-center gap-1">
            <span className="truncate text-[9px] font-medium text-muted">{weekday.format(day)}</span>
            <span aria-hidden="true" className={`grid size-6 place-items-center rounded-lg border ${date === today ? 'border-[var(--primary)]' : 'border-soft'} ${written ? 'bg-[var(--primary)] text-[var(--theme-on-primary)]' : 'bg-[var(--theme-tint)] text-muted'}`}>
              {written ? <Icon name="check" size={13} /> : written === null ? <span>·</span> : <span className="size-1 rounded-full bg-current opacity-50" />}
            </span>
          </li>
        })}
      </ul>
      {!summary.ready && current && <button type="button" onClick={() => setAttempt((value) => value + 1)} className="mt-2 text-xs font-medium text-[var(--primary)] underline">{t('Retry')}</button>}
    </div>
    <footer className="mt-auto flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-soft pt-3">
      <Link to="/reflections?today=1" className={secondaryButton}>{t(summary.action)}<Icon name="chevron-right" size={14} className="rtl:rotate-180" /></Link>
    </footer>
  </section>
}
