import { subtleLink } from './dashboardStyles'
import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import Skeleton from '../../components/ui/Skeleton'
import { useI18n } from '../locale/useI18n'

export function CardHeading({ icon, title, to, action }) {
  return <header className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
    <h2 className="m-0 flex items-center gap-2 text-sm font-semibold"><Icon name={icon} size={17} className="text-[var(--primary)]" />{title}</h2>
    {to && <Link to={to} className={subtleLink}>{action}<Icon name="chevron-right" size={13} className="rtl:rotate-180" /></Link>}
  </header>
}

export function DashboardSkeleton({ rows = 3, variant = 'list' }) {
  const { t } = useI18n()
  if (variant === 'goals') return <div role="status" aria-label={t('Loading your overview')} className="grid grid-cols-1 gap-2">
    {Array.from({ length: rows }, (_, index) => <div key={index} className="rounded-xl bg-[var(--theme-tint)] px-3 py-2.5"><Skeleton className="h-4 w-3/4" /><Skeleton className="mt-2 h-3 w-2/3" /><Skeleton className="mt-2 h-1.5 w-full" /></div>)}
  </div>
  return <div role="status" aria-label={t('Loading your overview')} className="grid gap-1">
    {Array.from({ length: rows }, (_, index) => <div key={index} className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-2"><Skeleton className="size-5 shrink-0 rounded-full" /><div className="min-w-0 flex-1"><Skeleton className={index % 2 ? 'h-3 w-2/3' : 'h-3 w-4/5'} /><Skeleton className="mt-2 h-2.5 w-1/3" /></div></div>)}
  </div>
}

export function FocusChartSkeleton({ period, year, month }) {
  const { t } = useI18n()
  const columns = period === 'week' ? 7 : period === 'year' ? 12 : new Date(year, month, 0).getDate()
  const height = [42, 68, 35, 80, 58, 25, 70]
  return <div role="status" aria-label={t('Loading your overview')}>
    <div className="mb-4 mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="rounded-xl bg-[var(--theme-tint)] px-3 py-2.5"><Skeleton className="h-3 w-2/3" /><Skeleton className="mt-2 h-6 w-1/2" /></div>)}
    </div>
    <div className="mb-2 flex h-4 items-center justify-between gap-2"><Skeleton className="h-3 w-28" /><Skeleton className="h-3 w-24" /></div>
    <div dir="ltr" className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2 sm:grid-cols-[3.5rem_minmax(0,1fr)]">
      <div className="flex h-40 flex-col items-end justify-between sm:h-44">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-2 w-6" />)}</div>
      <div className="grid h-40 items-end gap-[2px] border-b border-soft sm:h-44 sm:gap-1.5" style={{ gridTemplateColumns: 'repeat(' + columns + ', minmax(0, 1fr))' }}>
        {Array.from({ length: columns }, (_, i) => <div key={i} className="flex h-full items-end justify-center"><Skeleton className="w-full max-w-12 rounded-t-md rounded-b-none" style={{ height: height[i % height.length] + '%' }} /></div>)}
      </div>
      <div /><div className="flex min-h-7 items-center justify-between gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-2 w-5" />)}</div>
    </div>
    <Skeleton className="mt-2 h-3 w-36" />
  </div>
}

export function DashboardError({ message, onRetry }) {
  const { t } = useI18n()
  return <div role="alert" className="rounded-xl border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] p-3 text-xs leading-6 text-[var(--theme-danger)]">
    {t(message)}<button type="button" className="ms-2 min-h-8 rounded-lg px-2 font-semibold underline" onClick={onRetry}>{t('Retry')}</button>
  </div>
}
