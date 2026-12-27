import { subtleLink } from './dashboardStyles'
import { Link } from 'react-router'
import Icon from '../../components/ui/Icon'
import { useI18n } from '../locale/useI18n'

export function CardHeading({ icon, title, to, action }) {
  return <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
    <h2 className="m-0 flex items-center gap-2 text-sm font-semibold"><Icon name={icon} size={17} className="text-[var(--primary)]" />{title}</h2>
    {to && <Link to={to} className={subtleLink}>{action}<Icon name="chevron-right" size={13} className="rtl:rotate-180" /></Link>}
  </header>
}

export function DashboardSkeleton({ rows = 3 }) {
  const { t } = useI18n()
  return <div role="status" aria-label={t('Loading your overview')} className="space-y-3 py-2">
    {Array.from({ length: rows }, (_, index) => <div key={index} aria-hidden="true" className="h-11 animate-pulse rounded-xl bg-[var(--theme-tint)] motion-reduce:animate-none" />)}
  </div>
}

export function DashboardError({ message, onRetry }) {
  const { t } = useI18n()
  return <div role="alert" className="rounded-xl border border-[var(--theme-danger-border)] bg-[var(--theme-danger-tint)] p-3 text-xs leading-6 text-[var(--theme-danger)]">
    {t(message)}<button type="button" className="ms-2 min-h-8 rounded-lg px-2 font-semibold underline" onClick={onRetry}>{t('Retry')}</button>
  </div>
}
