import CountUp from '../ui/CountUp'
import StreakFlame from '../ui/StreakFlame'

export default function ActivityStreak({ activity, compact = false, pulseKey }) {
  if (!activity) return null
  const { streak, completed_today: complete } = activity
  const label = `Day streak: ${streak} ${streak === 1 ? 'day' : 'days'}`
  return <span className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border bg-[var(--theme-tint)] px-2 py-1 text-xs font-semibold tabular-nums text-[var(--theme-text)] ${complete ? 'border-[var(--theme-control-border)]' : 'border-soft'}`}
    aria-label={label} title={`${label}. Visit and finish one task or habit to count today.`}>
    <StreakFlame pulseKey={pulseKey} /><span><CountUp value={streak} />{!compact && '-day streak'}</span>
  </span>
}
