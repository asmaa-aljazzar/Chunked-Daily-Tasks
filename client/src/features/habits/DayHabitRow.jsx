import { useI18n } from '../locale/useI18n'
import { useState } from 'react'
import { useDispatch, useSelector, useStore } from 'react-redux'
import { Link, useOutletContext } from 'react-router'
import Icon from '../../components/ui/Icon'
import HabitProgressDialog from './HabitProgressDialog'
import HabitSymbol from './HabitSymbol'
import { habitColors, habitProgress } from './habitTracking'
import { saveHabit } from '../../store/slices/habitsSlice.js'

export default function DayHabitRow({ habit, date, editable, compact = false }) {
  const { t, language } = useI18n()
  const number = new Intl.NumberFormat(language === 'ar' ? 'ar-JO' : 'en')
  const dispatch = useDispatch()
  const store = useStore()
  const { activity, celebrateHabit, celebrateActivity } = useOutletContext()
  const { loadId, pending, checkIns, today } = useSelector((state) => state.habits)
  const [logging, setLogging] = useState(null)
  const [error, setError] = useState(null)
  const checkIn = checkIns[habit.id]
  const { amount: current, target, unit, completedWhileFrozen } = habitProgress(habit, date, checkIn)
  const done = current >= target
  const frozenToday = date === today && habit.frozen_days?.includes(date) && !done
  const measured = target !== 1 || Boolean(unit)
  const busy = Boolean(loadId || pending?.id === habit.id || checkIn)

  async function logProgress(event) {
    if (busy) return
    const origin = event.currentTarget.getBoundingClientRect()
    if (measured) {
      setLogging(origin)
      return
    }
    setError(null)
    const next = done ? 0 : 1
    const request = dispatch(saveHabit({ id: habit.id, checkIn: { date, amount: next } }))
    if (next > current && store.getState().habits.checkIns[habit.id]?.requestId === request.requestId) {
      celebrateHabit({ previous: current, amount: next, target }, origin)
    }
    const result = await request
    if (saveHabit.fulfilled.match(result)) {
      if (next > current) celebrateActivity(date, activity?.completed_today)
    } else {
      setError(result.payload?.message ?? 'Could not log progress.')
    }
  }

  const time = habit.planned_time?.slice(0, 5)
  return <div className={`flex min-w-0 gap-2 rounded-xl px-2.5 py-1.5 hover:bg-current/5 ${compact ? 'min-h-12 items-center' : 'h-[var(--task-row-height)] items-start'}`} style={habitColors(habit.color)}>
    <HabitSymbol symbol={habit.symbol} title={habit.title} animated={habit.animated} />
    <div className="min-w-0 flex-1">
      <div className="habit-day-name truncate max-sm:whitespace-normal max-sm:break-words text-xs font-semibold" title={habit.title}>{habit.title}</div>
      <div className="truncate max-sm:whitespace-normal max-sm:break-words text-[10px] text-muted">{[t('Habit'), time, (measured || current > target) && `${number.format(current)}/${number.format(target)} ${unit ?? t('times')}`].filter(Boolean).join(' · ')}</div>
      {error && <div role="alert" className="truncate text-[10px] text-[var(--theme-danger)]" title={t(error)}>{t(error)}</div>}
    </div>
    {frozenToday ? <Link to="/habits" className="shrink-0 rounded-lg border border-soft bg-[var(--theme-tint)] px-2 py-1.5 text-[10px] font-semibold text-[var(--theme-ink)] no-underline hover:underline" aria-label={t('Manage freeze for {title}', { title: habit.title })}>
      <span aria-hidden="true">❄ </span>{t('Frozen')}
    </Link> : editable ? <button type="button" onClick={logProgress} aria-disabled={busy || undefined}
      aria-label={t(measured ? 'Log progress for {title}' : 'Check in for {title}', { title: habit.title })} aria-pressed={measured ? undefined : done}
      className={`grid size-8 pointer-coarse:size-11 shrink-0 place-items-center rounded-lg border ${done && completedWhileFrozen ? 'habit-day-gold' : 'border-[var(--habit-ink)] text-[var(--habit-ink)] hover:bg-current/5 aria-pressed:bg-[var(--habit-color)] aria-pressed:text-[var(--habit-on-color)]'}`}>
      <Icon name={done ? 'check' : 'plus'} size={15} />
    </button> : done && <Icon name="check" className="shrink-0 text-[var(--habit-ink)]" />}
    {editable && done && !measured && <button type="button" aria-label={t('Log more for {title}', { title: habit.title })} aria-disabled={busy || undefined}
      onClick={(event) => { if (!busy) setLogging(event.currentTarget.getBoundingClientRect()) }}
      className="grid size-8 pointer-coarse:size-11 shrink-0 place-items-center rounded-lg text-[var(--habit-ink)] hover:bg-current/5">
      <Icon name="plus" size={14} />
    </button>}
    {logging && <HabitProgressDialog habit={habit} date={date} busy={busy} onClose={() => setLogging(null)}
      onRecord={(progress) => celebrateHabit(progress, logging)} />}
  </div>
}
