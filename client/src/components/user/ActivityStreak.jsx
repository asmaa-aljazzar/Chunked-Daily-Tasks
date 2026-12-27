import CountUp from '../ui/CountUp'
import StreakFlame from '../ui/StreakFlame'
import { useI18n } from '../../features/locale/useI18n'

export default function ActivityStreak({ activity, compact = false, pulseKey }) {
  const { t, language } = useI18n()
  if (!activity) return null
  const { streak, completed_today: complete } = activity
  const label = t('Day streak: {count}', { count: streak })
  return <span className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border bg-[var(--theme-tint)] px-2 py-1 text-xs font-semibold tabular-nums text-[var(--theme-text)] ${complete ? 'border-[var(--theme-control-border)]' : 'border-soft'}`}
    aria-label={label} title={t('{label}. Visit and finish one task or habit to count today.', { label })}>
    <StreakFlame pulseKey={pulseKey} /><span className="inline-flex items-center gap-1">{!compact && t('Day streak')}<CountUp locale={language} value={streak} /></span>
  </span>
}
